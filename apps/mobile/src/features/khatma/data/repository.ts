import { randomUUID } from 'expo-crypto';

import { openUserDb } from '@/core/db/user/open';
import type { SqlExecutor } from '@/core/db/sql-executor';

import {
  type KhatmaLog,
  type KhatmaPlan,
  type KhatmaType,
  KhatmaValidationError,
  LAST_VERSE_ID,
  isKhatmaPlanStatus,
  isKhatmaType,
} from './model';
import { addDays, toLocalDateString } from './plan';

export type UserStore = {
  db?: SqlExecutor;
  now?: () => number;
  uuid?: () => string;
};

export type KhatmaPlanPatch = {
  name?: string | null;
  type?: KhatmaType;
  durationDays?: number;
  startVerseId?: number;
  endVerseId?: number;
  startDate?: string;
};

type ResolvedStore = {
  db: SqlExecutor;
  now: () => number;
  uuid: () => string;
};

type OutboxOp = 'upsert' | 'delete';

type PlanRow = {
  id: string;
  name: string | null;
  type: string;
  durationDays: number;
  startVerseId: number;
  endVerseId: number;
  startDate: string;
  status: string;
  completedAt: number | null;
  clientUpdatedAt: number;
};

type LogRow = {
  id: string;
  planId: string;
  date: string;
  pagesRead: number;
  lastVerseId: number;
  clientUpdatedAt: number;
};

const PLAN_SELECT = `
  SELECT
    id,
    name,
    type,
    duration_days AS durationDays,
    start_verse_id AS startVerseId,
    end_verse_id AS endVerseId,
    start_date AS startDate,
    status,
    completed_at AS completedAt,
    client_updated_at AS clientUpdatedAt
  FROM khatma_plans
`;

const LOG_SELECT = `
  SELECT
    id,
    plan_id AS planId,
    date,
    pages_read AS pagesRead,
    last_verse_id AS lastVerseId,
    client_updated_at AS clientUpdatedAt
  FROM khatma_logs
`;

/** Several khatmas can be active at once (ADR 0130). Creating one never ends another. */
export function createPlan(
  input: {
    durationDays: number;
    startVerseId: number;
    endVerseId?: number;
    name?: string | null;
    type?: KhatmaType;
    startDate?: string;
  },
  store?: UserStore,
): KhatmaPlan {
  assertDuration(input.durationDays);
  const endVerseId = input.endVerseId ?? LAST_VERSE_ID;
  assertRange(input.startVerseId, endVerseId);

  const { db, now, uuid } = resolveStore(store);

  return db.transaction(() => {
    const clientUpdatedAt = now();
    const today = toLocalDateString(new Date(clientUpdatedAt));
    const startDate = input.startDate ?? today;
    assertStartDate(startDate, today);

    const plan: KhatmaPlan = {
      id: uuid(),
      name: normaliseName(input.name),
      type: input.type ?? 'tilawah',
      durationDays: input.durationDays,
      startVerseId: input.startVerseId,
      endVerseId,
      startDate,
      status: 'active',
      completedAt: null,
      clientUpdatedAt,
    };

    db.run(
      `INSERT INTO khatma_plans (
         id, name, type, duration_days, start_verse_id, end_verse_id, start_date, status, completed_at,
         client_updated_at, deleted_at, dirty
       ) VALUES (?, ?, ?, ?, ?, ?, ?, 'active', NULL, ?, NULL, 1)`,
      [
        plan.id,
        plan.name,
        plan.type,
        plan.durationDays,
        plan.startVerseId,
        plan.endVerseId,
        plan.startDate,
        clientUpdatedAt,
      ],
    );

    writeOutbox(db, {
      entity: 'khatma_plan',
      entityId: plan.id,
      op: 'upsert',
      payload: JSON.stringify(planPayload(plan, clientUpdatedAt)),
      clientUpdatedAt,
    });

    return plan;
  });
}

export function logPagesRead(
  planId: string,
  input: { date: string; pagesRead: number; lastVerseId: number },
  store?: UserStore,
): KhatmaLog {
  if (!Number.isInteger(input.pagesRead) || input.pagesRead <= 0) {
    throw new KhatmaValidationError('pages_read_invalid');
  }

  const { db, now, uuid } = resolveStore(store);

  return db.transaction(() => {
    const clientUpdatedAt = now();
    const live = db.get<LogRow>(
      `${LOG_SELECT} WHERE plan_id = ? AND date = ? AND deleted_at IS NULL`,
      [planId, input.date],
    );

    if (live !== undefined) {
      const pagesRead = Math.max(live.pagesRead, input.pagesRead);
      const lastVerseId = Math.max(live.lastVerseId, input.lastVerseId);

      db.run(
        `UPDATE khatma_logs
         SET pages_read = ?, last_verse_id = ?, client_updated_at = ?, dirty = 1
         WHERE id = ?`,
        [pagesRead, lastVerseId, clientUpdatedAt, live.id],
      );

      const log: KhatmaLog = {
        id: live.id,
        planId,
        date: input.date,
        pagesRead,
        lastVerseId,
        clientUpdatedAt,
      };

      writeOutbox(db, {
        entity: 'khatma_log',
        entityId: live.id,
        op: 'upsert',
        payload: JSON.stringify(logPayload(log, clientUpdatedAt)),
        clientUpdatedAt,
      });

      return log;
    }

    const id = uuid();
    db.run(
      `INSERT INTO khatma_logs (
         id, plan_id, date, pages_read, last_verse_id, client_updated_at, deleted_at, dirty
       ) VALUES (?, ?, ?, ?, ?, ?, NULL, 1)`,
      [id, planId, input.date, input.pagesRead, input.lastVerseId, clientUpdatedAt],
    );

    const log: KhatmaLog = {
      id,
      planId,
      date: input.date,
      pagesRead: input.pagesRead,
      lastVerseId: input.lastVerseId,
      clientUpdatedAt,
    };

    writeOutbox(db, {
      entity: 'khatma_log',
      entityId: id,
      op: 'upsert',
      payload: JSON.stringify(logPayload(log, clientUpdatedAt)),
      clientUpdatedAt,
    });

    return log;
  });
}

export function endPlan(planId: string, status: 'completed' | 'abandoned', store?: UserStore): KhatmaPlan | null {
  if (status !== 'completed' && status !== 'abandoned') {
    throw new KhatmaValidationError('plan_status_invalid');
  }

  const { db, now } = resolveStore(store);

  return db.transaction(() => {
    const live = db.get<PlanRow>(`${PLAN_SELECT} WHERE id = ? AND deleted_at IS NULL`, [planId]);
    if (live === undefined) {
      return null;
    }

    const clientUpdatedAt = now();
    const completedAt = clientUpdatedAt;

    db.run(
      `UPDATE khatma_plans
       SET status = ?, completed_at = ?, client_updated_at = ?, dirty = 1
       WHERE id = ?`,
      [status, completedAt, clientUpdatedAt, planId],
    );

    const plan = asPlan({ ...live, status, completedAt, clientUpdatedAt });

    writeOutbox(db, {
      entity: 'khatma_plan',
      entityId: planId,
      op: 'upsert',
      payload: JSON.stringify(planPayload(plan, clientUpdatedAt)),
      clientUpdatedAt,
    });

    return plan;
  });
}

/**
 * Edits a live active plan. Fields absent from the patch keep their value. Name, type and duration can change at any
 * time; the range and start date only before the first page is logged (ADR 0130 item 6).
 */
export function updatePlan(planId: string, patch: KhatmaPlanPatch, store?: UserStore): KhatmaPlan | null {
  if (patch.durationDays !== undefined) {
    assertDuration(patch.durationDays);
  }

  const { db, now } = resolveStore(store);

  return db.transaction(() => {
    const live = findActivePlanRow(db, planId);
    if (live === undefined) {
      return null;
    }

    const clientUpdatedAt = now();
    const next = {
      name: patch.name !== undefined ? normaliseName(patch.name) : live.name,
      type: patch.type ?? live.type,
      durationDays: patch.durationDays ?? live.durationDays,
      startVerseId: patch.startVerseId ?? live.startVerseId,
      endVerseId: patch.endVerseId ?? live.endVerseId,
      startDate: patch.startDate ?? live.startDate,
    };
    assertRange(next.startVerseId, next.endVerseId);

    const startsChanged =
      next.startVerseId !== live.startVerseId ||
      next.endVerseId !== live.endVerseId ||
      next.startDate !== live.startDate;
    if (startsChanged) {
      if (hasLiveLog(db, planId)) {
        throw new KhatmaValidationError('plan_started');
      }
      if (next.startDate !== live.startDate) {
        assertStartDate(next.startDate, toLocalDateString(new Date(clientUpdatedAt)));
      }
    }

    db.run(
      `UPDATE khatma_plans
       SET name = ?, type = ?, duration_days = ?, start_verse_id = ?, end_verse_id = ?, start_date = ?,
           client_updated_at = ?, dirty = 1
       WHERE id = ?`,
      [
        next.name,
        next.type,
        next.durationDays,
        next.startVerseId,
        next.endVerseId,
        next.startDate,
        clientUpdatedAt,
        planId,
      ],
    );

    const plan = asPlan({ ...live, ...next, clientUpdatedAt });

    writeOutbox(db, {
      entity: 'khatma_plan',
      entityId: planId,
      op: 'upsert',
      payload: JSON.stringify(planPayload(plan, clientUpdatedAt)),
      clientUpdatedAt,
    });

    return plan;
  });
}

/** Every live active plan, oldest first (start date, then insertion order). */
export function listActivePlans(store?: UserStore): KhatmaPlan[] {
  const { db } = resolveStore(store);
  return db
    .all<PlanRow>(`${PLAN_SELECT} WHERE status = 'active' AND deleted_at IS NULL ORDER BY start_date ASC, rowid ASC`)
    .map(asPlan);
}

export function listLogsForPlan(planId: string, store?: UserStore): KhatmaLog[] {
  const { db } = resolveStore(store);
  return db
    .all<LogRow>(`${LOG_SELECT} WHERE plan_id = ? AND deleted_at IS NULL ORDER BY date ASC, id ASC`, [planId])
    .map(asLog);
}

/** Furthest live log verse for the plan; the khatma position marker is derived from logs, not stored separately. */
export function getKhatmaMarkerVerseId(planId: string, store?: UserStore): number | null {
  const { db } = resolveStore(store);
  const row = db.get<{ markerVerseId: number | null }>(
    `SELECT max(last_verse_id) AS markerVerseId
     FROM khatma_logs
     WHERE plan_id = ? AND deleted_at IS NULL`,
    [planId],
  );
  return row?.markerVerseId ?? null;
}

/**
 * Called when the reader marks an ayah as the khatma position («علّمها كموضع الختمة»).
 * The marker is the furthest `last_verse_id` across live logs; each move derives today's log from page delta.
 * A further ayah on an already counted page only moves the marker (the last log keeps its page count).
 * Idempotent; backward moves are ignored (history never shrinks). An ayah outside the plan's range is refused.
 * Completes only on the last verse of the plan's range (`endVerseId`).
 * Caller resolves `page` / `startPage` from content.db.
 * SqlExecutor does not nest transactions, so reads run first then logPagesRead / endPlan commit separately.
 */
export function updateKhatmaPosition(
  input: {
    planId: string;
    page: number;
    verseId: number;
    startPage: number;
  },
  store?: UserStore,
): { logged: boolean; completed: boolean } {
  const { db, now } = resolveStore(store);

  const row = findActivePlanRow(db, input.planId);
  if (row === undefined) {
    return { logged: false, completed: false };
  }
  const plan = asPlan(row);
  if (input.verseId < plan.startVerseId || input.verseId > plan.endVerseId) {
    return { logged: false, completed: false };
  }

  const pagesReadTotal = Math.max(0, input.page - input.startPage + 1);
  if (pagesReadTotal === 0) {
    return { logged: false, completed: false };
  }

  const logs = listLogsForPlan(plan.id, store);
  const today = toLocalDateString(new Date(now()));
  const todayLog = logs.find((log) => log.date === today);
  const pagesLoggedBeforeToday =
    logs.reduce((sum, log) => sum + log.pagesRead, 0) - (todayLog?.pagesRead ?? 0);
  const todayPages = pagesReadTotal - pagesLoggedBeforeToday;

  let logged = false;
  const priorTodayPages = todayLog?.pagesRead ?? 0;
  if (todayPages > priorTodayPages) {
    logPagesRead(plan.id, { date: today, pagesRead: todayPages, lastVerseId: input.verseId }, store);
    logged = true;
  } else {
    // Same page or no new page: move the marker only if this ayah is further than any logged verse.
    const last = logs[logs.length - 1];
    const furthestVerseId = logs.reduce((max, log) => Math.max(max, log.lastVerseId), 0);
    if (last !== undefined && input.verseId > furthestVerseId) {
      logPagesRead(
        plan.id,
        { date: last.date, pagesRead: last.pagesRead, lastVerseId: input.verseId },
        store,
      );
      logged = true;
    }
  }

  let completed = false;
  if (input.verseId === plan.endVerseId) {
    endPlan(plan.id, 'completed', store);
    completed = true;
  }

  return { logged, completed };
}

function resolveStore(store?: UserStore): ResolvedStore {
  return {
    db: store?.db ?? defaultExecutor(),
    now: store?.now ?? Date.now,
    uuid: store?.uuid ?? randomUUID,
  };
}

function defaultExecutor(): SqlExecutor {
  return openUserDb().executor;
}

function assertDuration(durationDays: number): void {
  if (!Number.isInteger(durationDays) || durationDays <= 0) {
    throw new KhatmaValidationError('duration_invalid');
  }
}

function assertRange(startVerseId: number, endVerseId: number): void {
  const valid =
    Number.isInteger(startVerseId) &&
    Number.isInteger(endVerseId) &&
    startVerseId >= 1 &&
    startVerseId <= endVerseId &&
    endVerseId <= LAST_VERSE_ID;
  if (!valid) {
    throw new KhatmaValidationError('range_invalid');
  }
}

/** `yyyy-mm-dd`, a real calendar date, not before `today`. */
function assertStartDate(startDate: string, today: string): void {
  const valid = /^\d{4}-\d{2}-\d{2}$/.test(startDate) && addDays(startDate, 0) === startDate && startDate >= today;
  if (!valid) {
    throw new KhatmaValidationError('start_date_invalid');
  }
}

function normaliseName(name: string | null | undefined): string | null {
  const trimmed = name?.trim() ?? '';
  return trimmed === '' ? null : trimmed;
}

function findActivePlanRow(db: SqlExecutor, planId: string): PlanRow | undefined {
  return db.get<PlanRow>(`${PLAN_SELECT} WHERE id = ? AND status = 'active' AND deleted_at IS NULL`, [planId]);
}

function hasLiveLog(db: SqlExecutor, planId: string): boolean {
  return db.get(`SELECT 1 AS found FROM khatma_logs WHERE plan_id = ? AND deleted_at IS NULL LIMIT 1`, [planId]) !== undefined;
}

function writeOutbox(
  db: SqlExecutor,
  change: { entity: string; entityId: string; op: OutboxOp; payload: string; clientUpdatedAt: number },
): void {
  db.run(
    `INSERT INTO outbox (entity, entity_id, op, payload, client_updated_at, attempts)
     VALUES (?, ?, ?, ?, ?, 0)
     ON CONFLICT(entity, entity_id) DO UPDATE SET
       op = excluded.op,
       payload = excluded.payload,
       client_updated_at = excluded.client_updated_at,
       attempts = 0`,
    [change.entity, change.entityId, change.op, change.payload, change.clientUpdatedAt],
  );
}

function planPayload(plan: KhatmaPlan, clientUpdatedAt: number) {
  return {
    id: plan.id,
    name: plan.name,
    type: plan.type,
    duration_days: plan.durationDays,
    start_verse_id: plan.startVerseId,
    end_verse_id: plan.endVerseId,
    start_date: plan.startDate,
    status: plan.status,
    completed_at: plan.completedAt,
    client_updated_at: clientUpdatedAt,
  };
}

function logPayload(log: KhatmaLog, clientUpdatedAt: number) {
  return {
    id: log.id,
    plan_id: log.planId,
    date: log.date,
    pages_read: log.pagesRead,
    last_verse_id: log.lastVerseId,
    client_updated_at: clientUpdatedAt,
  };
}

function asPlan(row: PlanRow): KhatmaPlan {
  if (!isKhatmaPlanStatus(row.status)) {
    throw new Error(`Unknown khatma plan status "${row.status}".`);
  }
  if (!isKhatmaType(row.type)) {
    throw new Error(`Unknown khatma type "${row.type}".`);
  }

  return {
    id: row.id,
    name: row.name,
    type: row.type,
    durationDays: row.durationDays,
    startVerseId: row.startVerseId,
    endVerseId: row.endVerseId,
    startDate: row.startDate,
    status: row.status,
    completedAt: row.completedAt,
    clientUpdatedAt: row.clientUpdatedAt,
  };
}

function asLog(row: LogRow): KhatmaLog {
  return { ...row };
}
