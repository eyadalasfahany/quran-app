import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

import { configureUserDatabase } from '@/core/db/user/pragmas';
import type { SqlExecutor } from '@/core/db/sql-executor';

import { applyContentMigrations } from '../../../../jest/apply-content-migrations';
import { openNodeSqlite } from '../../../../jest/node-sqlite-executor';
import { KhatmaValidationError } from './model';
import {
  createPlan,
  endPlan,
  getKhatmaMarkerVerseId,
  listLogsForPlan,
  logPagesRead,
  listActivePlans,
  updateKhatmaPosition,
  updatePlan,
} from './repository';

jest.mock('expo-crypto', () => ({
  randomUUID: () => globalThis.crypto.randomUUID(),
}));

const migrationsDir = join(process.cwd(), 'src/core/db/user/migrations');

type OutboxRow = {
  seq: number;
  entity: string;
  entity_id: string;
  op: string;
  payload: string;
  client_updated_at: number;
  attempts: number;
};

function openUser(): { database: DatabaseSync; executor: SqlExecutor } {
  const opened = openNodeSqlite(':memory:');
  configureUserDatabase(opened.executor);
  applyContentMigrations(opened.executor, migrationsDir);
  return opened;
}

function outbox(database: DatabaseSync): OutboxRow[] {
  return database
    .prepare(
      `SELECT seq, entity, entity_id, op, payload, client_updated_at, attempts
       FROM outbox ORDER BY seq`,
    )
    .all() as OutboxRow[];
}

function activePlanCount(database: DatabaseSync): number {
  const row = database
    .prepare(`SELECT count(*) AS count FROM khatma_plans WHERE status = 'active' AND deleted_at IS NULL`)
    .get() as { count: number };
  return row.count;
}

function localMs(year: number, month: number, day: number, hour = 12): number {
  return new Date(year, month - 1, day, hour, 0, 0, 0).getTime();
}

function codeOf(fn: () => unknown): string | undefined {
  try {
    fn();
    return undefined;
  } catch (error) {
    return (error as KhatmaValidationError).code;
  }
}

function outboxCount(database: DatabaseSync): number {
  const row = database.prepare(`SELECT count(*) AS count FROM outbox`).get() as { count: number };
  return row.count;
}

describe('khatma repository', () => {
  let database: DatabaseSync;
  let executor: SqlExecutor;

  beforeEach(() => {
    const opened = openUser();
    database = opened.database;
    executor = opened.executor;
  });

  afterEach(() => {
    database.close();
  });

  it('rejects invalid duration and pages read', () => {
    expect(() => createPlan({ durationDays: 0, startVerseId: 1 }, { db: executor })).toThrow(KhatmaValidationError);
    expect(() => logPagesRead('plan-1', { date: '2026-01-01', pagesRead: 0, lastVerseId: 1 }, { db: executor })).toThrow(
      KhatmaValidationError,
    );
  });

  it('createPlan leaves a previous active plan active and writes outbox rows', () => {
    const first = createPlan({ durationDays: 30, startVerseId: 1 }, { db: executor, now: () => 100, uuid: () => 'plan-1' });
    expect(first.status).toBe('active');

    const second = createPlan({ durationDays: 7, startVerseId: 50 }, { db: executor, now: () => 200, uuid: () => 'plan-2' });
    expect(second.id).toBe('plan-2');
    expect(activePlanCount(database)).toBe(2);

    const firstRow = database.prepare(`SELECT status, completed_at, dirty FROM khatma_plans WHERE id = 'plan-1'`).get() as {
      status: string;
      completed_at: number | null;
      dirty: number;
    };
    expect(firstRow).toEqual({ status: 'active', completed_at: null, dirty: 1 });

    const rows = outbox(database);
    expect(rows.some((row) => row.entity === 'khatma_plan' && row.entity_id === 'plan-1')).toBe(true);
    expect(rows.some((row) => row.entity === 'khatma_plan' && row.entity_id === 'plan-2')).toBe(true);
  });

  it('creating a khatma leaves the others active with their logs', () => {
    createPlan({ durationDays: 30, startVerseId: 1 }, { db: executor, now: () => localMs(2026, 1, 1), uuid: () => 'plan-1' });
    logPagesRead(
      'plan-1',
      { date: '2026-01-01', pagesRead: 3, lastVerseId: 100 },
      { db: executor, now: () => localMs(2026, 1, 1), uuid: () => 'log-1' },
    );

    createPlan({ durationDays: 7, startVerseId: 50 }, { db: executor, now: () => localMs(2026, 1, 1), uuid: () => 'plan-2' });

    expect(activePlanCount(database)).toBe(2);
    expect((listActivePlans({ db: executor })[0] ?? null)?.id).toBe('plan-1');
    expect(listLogsForPlan('plan-1', { db: executor })).toEqual([expect.objectContaining({ pagesRead: 3 })]);
  });

  it('writes the new fields to the outbox payload, with a trimmed name', () => {
    const at = { db: executor, now: () => localMs(2026, 1, 1) };
    createPlan({ durationDays: 30, startVerseId: 1 }, { ...at, uuid: () => 'plan-1' });
    createPlan(
      { durationDays: 7, startVerseId: 1, endVerseId: 600, name: '  Review week  ', type: 'review' },
      { ...at, uuid: () => 'plan-2' },
    );

    const payload = (id: string) =>
      JSON.parse(outbox(database).find((r) => r.entity === 'khatma_plan' && r.entity_id === id)?.payload ?? '{}');
    expect(payload('plan-1')).toMatchObject({ name: null, type: 'tilawah', end_verse_id: 6236 });
    expect(payload('plan-2')).toMatchObject({ name: 'Review week', type: 'review', end_verse_id: 600 });
  });

  it('lists active plans oldest first by start date, then insertion order', () => {
    const at = { db: executor, now: () => localMs(2026, 1, 1) };
    createPlan({ durationDays: 30, startVerseId: 1, startDate: '2026-01-05' }, { ...at, uuid: () => 'a' });
    createPlan({ durationDays: 30, startVerseId: 1, startDate: '2026-01-03' }, { ...at, uuid: () => 'b' });
    createPlan({ durationDays: 30, startVerseId: 1, startDate: '2026-01-05' }, { ...at, uuid: () => 'c' });

    expect(listActivePlans(at).map((plan) => plan.id)).toEqual(['b', 'a', 'c']);
    expect((listActivePlans(at)[0] ?? null)?.id).toBe('b');
  });

  it('rejects a range outside the Quran and a start date that is not a real day in the future', () => {
    const at = { db: executor, now: () => localMs(2026, 1, 1) };

    expect(codeOf(() => createPlan({ durationDays: 30, startVerseId: 0 }, at))).toBe('range_invalid');
    expect(codeOf(() => createPlan({ durationDays: 30, startVerseId: 50, endVerseId: 49 }, at))).toBe('range_invalid');
    expect(codeOf(() => createPlan({ durationDays: 30, startVerseId: 1, endVerseId: 6237 }, at))).toBe('range_invalid');
    expect(codeOf(() => createPlan({ durationDays: 30, startVerseId: 1.5 }, at))).toBe('range_invalid');
    expect(codeOf(() => createPlan({ durationDays: 30, startVerseId: 1, startDate: '2025-12-31' }, at))).toBe(
      'start_date_invalid',
    );
    expect(codeOf(() => createPlan({ durationDays: 30, startVerseId: 1, startDate: '2026-1-5' }, at))).toBe(
      'start_date_invalid',
    );
    expect(codeOf(() => createPlan({ durationDays: 30, startVerseId: 1, startDate: '2026-02-30' }, at))).toBe(
      'start_date_invalid',
    );
    expect(activePlanCount(database)).toBe(0);
  });

  it('logPagesRead inserts and merges same-day logs by larger pages and further verse', () => {
    createPlan({ durationDays: 30, startVerseId: 1 }, { db: executor, now: () => 100, uuid: () => 'plan-1' });

    const created = logPagesRead(
      'plan-1',
      { date: '2026-01-01', pagesRead: 10, lastVerseId: 100 },
      { db: executor, now: () => 110, uuid: () => 'log-1' },
    );
    expect(created).toEqual({
      id: 'log-1',
      planId: 'plan-1',
      date: '2026-01-01',
      pagesRead: 10,
      lastVerseId: 100,
      clientUpdatedAt: 110,
    });

    const merged = logPagesRead(
      'plan-1',
      { date: '2026-01-01', pagesRead: 8, lastVerseId: 200 },
      { db: executor, now: () => 120 },
    );
    expect(merged).toEqual({
      id: 'log-1',
      planId: 'plan-1',
      date: '2026-01-01',
      pagesRead: 10,
      lastVerseId: 200,
      clientUpdatedAt: 120,
    });

    expect(listLogsForPlan('plan-1', { db: executor })).toEqual([merged]);
    expect(outbox(database).some((row) => row.entity === 'khatma_log' && row.entity_id === 'log-1')).toBe(true);
  });

  it('endPlan sets status and completed_at', () => {
    createPlan({ durationDays: 15, startVerseId: 1 }, { db: executor, now: () => 100, uuid: () => 'plan-1' });
    const ended = endPlan('plan-1', 'completed', { db: executor, now: () => 300 });
    expect(ended).toMatchObject({ id: 'plan-1', status: 'completed', completedAt: 300, clientUpdatedAt: 300 });
    expect((listActivePlans({ db: executor })[0] ?? null)).toBeNull();
  });

  describe('updatePlan', () => {
    it('keeps id, start date, status and logs, changes only the duration, and writes the outbox', () => {
      createPlan({ durationDays: 30, startVerseId: 1 }, { db: executor, now: () => localMs(2026, 1, 1), uuid: () => 'plan-1' });
      logPagesRead(
        'plan-1',
        { date: '2026-01-01', pagesRead: 220, lastVerseId: 500 },
        { db: executor, now: () => localMs(2026, 1, 1), uuid: () => 'log-1' },
      );
      const logsBefore = listLogsForPlan('plan-1', { db: executor });

      const updated = updatePlan('plan-1', { durationDays: 71 }, { db: executor, now: () => localMs(2026, 1, 12) });

      expect(updated).toEqual({
        id: 'plan-1',
        name: null,
        type: 'tilawah',
        durationDays: 71,
        startVerseId: 1,
        endVerseId: 6236,
        startDate: '2026-01-01',
        status: 'active',
        completedAt: null,
        clientUpdatedAt: localMs(2026, 1, 12),
      });
      expect((listActivePlans({ db: executor })[0] ?? null)).toEqual(updated);
      expect(listLogsForPlan('plan-1', { db: executor })).toEqual(logsBefore);

      const row = database.prepare(`SELECT dirty FROM khatma_plans WHERE id = 'plan-1'`).get() as { dirty: number };
      expect(row.dirty).toBe(1);

      const planRow = outbox(database).find((r) => r.entity === 'khatma_plan' && r.entity_id === 'plan-1');
      expect(JSON.parse(planRow?.payload ?? '{}')).toMatchObject({ id: 'plan-1', duration_days: 71, status: 'active' });
    });

    it('rejects a duration of 0', () => {
      createPlan({ durationDays: 30, startVerseId: 1 }, { db: executor, now: () => localMs(2026, 1, 1), uuid: () => 'plan-1' });
      expect(() => updatePlan('plan-1', { durationDays: 0 }, { db: executor })).toThrow(KhatmaValidationError);
    });

    it('returns null for an unknown plan and writes nothing', () => {
      const before = outboxCount(database);
      expect(updatePlan('missing', { durationDays: 71 }, { db: executor })).toBeNull();
      expect(outboxCount(database)).toBe(before);
    });

    it('returns null for an ended plan and writes nothing', () => {
      createPlan({ durationDays: 30, startVerseId: 1 }, { db: executor, now: () => localMs(2026, 1, 1), uuid: () => 'plan-1' });
      endPlan('plan-1', 'abandoned', { db: executor, now: () => localMs(2026, 1, 2) });
      const before = outboxCount(database);
      expect(updatePlan('plan-1', { durationDays: 71 }, { db: executor })).toBeNull();
      expect(outboxCount(database)).toBe(before);
    });
  });

  describe('updateKhatmaPosition', () => {
    const positionBase = { startPage: 1, verseId: 500 };

    it('does nothing when there is no active plan', () => {
      const result = updateKhatmaPosition(
        { planId: 'plan-1', ...positionBase, page: 10 },
        { db: executor, now: () => localMs(2026, 1, 1) },
      );
      expect(result).toEqual({ logged: false, completed: false });
      expect(outboxCount(database)).toBe(0);
    });

    it('does nothing when the position is behind the plan start page', () => {
      createPlan({ durationDays: 30, startVerseId: 1 }, { db: executor, now: () => localMs(2026, 1, 1), uuid: () => 'plan-1' });
      const result = updateKhatmaPosition(
        { planId: 'plan-1', page: 5, verseId: 50, startPage: 10 },
        { db: executor, now: () => localMs(2026, 1, 1) },
      );
      expect(result).toEqual({ logged: false, completed: false });
      expect(listLogsForPlan('plan-1', { db: executor })).toEqual([]);
    });

    it('inserts today log on the first position update of the day', () => {
      createPlan({ durationDays: 30, startVerseId: 1 }, { db: executor, now: () => localMs(2026, 1, 1), uuid: () => 'plan-1' });
      const store = { db: executor, now: () => localMs(2026, 1, 1), uuid: () => 'log-1' };
      const result = updateKhatmaPosition({ planId: 'plan-1', ...positionBase, page: 10 }, store);
      expect(result).toEqual({ logged: true, completed: false });
      expect(listLogsForPlan('plan-1', store)).toEqual([
        {
          id: 'log-1',
          planId: 'plan-1',
          date: '2026-01-01',
          pagesRead: 10,
          lastVerseId: 500,
          clientUpdatedAt: localMs(2026, 1, 1),
        },
      ]);
      expect(outbox(database).some((row) => row.entity === 'khatma_log')).toBe(true);
    });

    it('grows today log when the marker advances further the same day', () => {
      createPlan({ durationDays: 30, startVerseId: 1 }, { db: executor, now: () => localMs(2026, 1, 1), uuid: () => 'plan-1' });
      const store = { db: executor, now: () => localMs(2026, 1, 1), uuid: () => 'log-1' };
      updateKhatmaPosition({ planId: 'plan-1', ...positionBase, page: 10 }, store);
      updateKhatmaPosition({ planId: 'plan-1', ...positionBase, page: 20, verseId: 600 }, { db: executor, now: () => localMs(2026, 1, 1, 18) });
      const logs = listLogsForPlan('plan-1', { db: executor });
      expect(logs).toHaveLength(1);
      expect(logs[0]).toMatchObject({ date: '2026-01-01', pagesRead: 20, lastVerseId: 600 });
    });

    it('does not write when the marker is unmoved or moved backward the same day', () => {
      createPlan({ durationDays: 30, startVerseId: 1 }, { db: executor, now: () => localMs(2026, 1, 1), uuid: () => 'plan-1' });
      const store = { db: executor, now: () => localMs(2026, 1, 1), uuid: () => 'log-1' };
      updateKhatmaPosition({ planId: 'plan-1', ...positionBase, page: 20 }, store);
      const before = outboxCount(database);
      expect(updateKhatmaPosition({ planId: 'plan-1', ...positionBase, page: 20 }, store)).toEqual({
        logged: false,
        completed: false,
      });
      expect(updateKhatmaPosition({ planId: 'plan-1', ...positionBase, page: 15, verseId: 100 }, store)).toEqual({
        logged: false,
        completed: false,
      });
      expect(outboxCount(database)).toBe(before);
    });

    it('opens a new log row after midnight and leaves yesterday untouched', () => {
      createPlan({ durationDays: 30, startVerseId: 1 }, { db: executor, now: () => localMs(2026, 1, 1), uuid: () => 'plan-1' });
      updateKhatmaPosition({ planId: 'plan-1', ...positionBase, page: 10 }, {
        db: executor,
        now: () => localMs(2026, 1, 1),
        uuid: () => 'log-day-1',
      });
      updateKhatmaPosition({ planId: 'plan-1', ...positionBase, page: 15 }, {
        db: executor,
        now: () => localMs(2026, 1, 2),
        uuid: () => 'log-day-2',
      });
      expect(listLogsForPlan('plan-1', { db: executor })).toEqual([
        expect.objectContaining({ date: '2026-01-01', pagesRead: 10 }),
        expect.objectContaining({ date: '2026-01-02', pagesRead: 5 }),
      ]);
    });

    it('completes the plan at the final page and ignores later updates', () => {
      createPlan({ durationDays: 7, startVerseId: 1 }, { db: executor, now: () => localMs(2026, 1, 1), uuid: () => 'plan-1' });
      const store = { db: executor, now: () => localMs(2026, 1, 1), uuid: () => 'log-1' };
      const done = updateKhatmaPosition({ planId: 'plan-1', ...positionBase, page: 604, verseId: 6236 }, store);
      expect(done).toEqual({ logged: true, completed: true });
      expect((listActivePlans(store)[0] ?? null)).toBeNull();
      const planRow = database.prepare(`SELECT status, completed_at FROM khatma_plans WHERE id = 'plan-1'`).get() as {
        status: string;
        completed_at: number | null;
      };
      expect(planRow.status).toBe('completed');
      expect(planRow.completed_at).toBe(localMs(2026, 1, 1));

      const again = updateKhatmaPosition({ planId: 'plan-1', ...positionBase, page: 604, verseId: 6236 }, store);
      expect(again).toEqual({ logged: false, completed: false });
    });

    it('does not complete on an ayah of the final page that is not the last verse', () => {
      createPlan({ durationDays: 7, startVerseId: 1 }, { db: executor, now: () => localMs(2026, 1, 1), uuid: () => 'plan-1' });
      const store = { db: executor, now: () => localMs(2026, 1, 1), uuid: () => 'log-1' };
      expect(updateKhatmaPosition({ planId: 'plan-1', ...positionBase, page: 604, verseId: 6222 }, store)).toEqual({
        logged: true,
        completed: false,
      });
      expect((listActivePlans(store)[0] ?? null)?.id).toBe('plan-1');

      expect(updateKhatmaPosition({ planId: 'plan-1', ...positionBase, page: 604, verseId: 6236 }, store)).toEqual({
        logged: true,
        completed: true,
      });
      expect((listActivePlans(store)[0] ?? null)).toBeNull();
    });

    it('moves the marker on the same page the same day without changing pages', () => {
      createPlan({ durationDays: 30, startVerseId: 1 }, { db: executor, now: () => localMs(2026, 1, 1), uuid: () => 'plan-1' });
      const store = { db: executor, now: () => localMs(2026, 1, 1), uuid: () => 'log-1' };
      updateKhatmaPosition({ planId: 'plan-1', ...positionBase, page: 20, verseId: 600 }, store);
      expect(updateKhatmaPosition({ planId: 'plan-1', ...positionBase, page: 20, verseId: 700 }, store)).toEqual({
        logged: true,
        completed: false,
      });
      expect(listLogsForPlan('plan-1', store)).toEqual([
        expect.objectContaining({ date: '2026-01-01', pagesRead: 20, lastVerseId: 700 }),
      ]);
    });

    it('moves the marker on the same page the next day without a new log row', () => {
      createPlan({ durationDays: 30, startVerseId: 1 }, { db: executor, now: () => localMs(2026, 1, 1), uuid: () => 'plan-1' });
      updateKhatmaPosition({ planId: 'plan-1', ...positionBase, page: 10, verseId: 500 }, {
        db: executor,
        now: () => localMs(2026, 1, 1),
        uuid: () => 'log-day-1',
      });
      expect(updateKhatmaPosition({ planId: 'plan-1', ...positionBase, page: 10, verseId: 600 }, {
        db: executor,
        now: () => localMs(2026, 1, 2),
        uuid: () => 'log-day-2',
      })).toEqual({ logged: true, completed: false });
      expect(listLogsForPlan('plan-1', { db: executor })).toEqual([
        expect.objectContaining({ id: 'log-day-1', date: '2026-01-01', pagesRead: 10, lastVerseId: 600 }),
      ]);
    });

    it('attributes cross-day progress to today only', () => {
      createPlan({ durationDays: 30, startVerseId: 1 }, { db: executor, now: () => localMs(2026, 1, 1), uuid: () => 'plan-1' });
      logPagesRead(
        'plan-1',
        { date: '2026-01-01', pagesRead: 20, lastVerseId: 100 },
        { db: executor, now: () => localMs(2026, 1, 1), uuid: () => 'log-day-1' },
      );
      updateKhatmaPosition({ planId: 'plan-1', ...positionBase, page: 45 }, {
        db: executor,
        now: () => localMs(2026, 1, 2),
        uuid: () => 'log-day-2',
      });
      expect(listLogsForPlan('plan-1', { db: executor })).toEqual([
        expect.objectContaining({ date: '2026-01-01', pagesRead: 20 }),
        expect.objectContaining({ date: '2026-01-02', pagesRead: 25 }),
      ]);
    });
  });

  describe('getKhatmaMarkerVerseId', () => {
    it('returns null when the plan has no logs', () => {
      createPlan({ durationDays: 30, startVerseId: 1 }, { db: executor, now: () => localMs(2026, 1, 1), uuid: () => 'plan-1' });
      expect(getKhatmaMarkerVerseId('plan-1', { db: executor })).toBeNull();
    });

    it('returns the furthest last_verse_id after position updates', () => {
      createPlan({ durationDays: 30, startVerseId: 1 }, { db: executor, now: () => localMs(2026, 1, 1), uuid: () => 'plan-1' });
      const store = { db: executor, now: () => localMs(2026, 1, 1), uuid: () => 'log-1' };
      updateKhatmaPosition({ planId: 'plan-1', startPage: 1, page: 10, verseId: 500 }, store);
      updateKhatmaPosition({ planId: 'plan-1', startPage: 1, page: 20, verseId: 800 }, store);
      expect(getKhatmaMarkerVerseId('plan-1', store)).toBe(800);
    });

    it('keeps the furthest verse when a backward move does not write', () => {
      createPlan({ durationDays: 30, startVerseId: 1 }, { db: executor, now: () => localMs(2026, 1, 1), uuid: () => 'plan-1' });
      const store = { db: executor, now: () => localMs(2026, 1, 1), uuid: () => 'log-1' };
      updateKhatmaPosition({ planId: 'plan-1', startPage: 1, page: 20, verseId: 800 }, store);
      updateKhatmaPosition({ planId: 'plan-1', startPage: 1, page: 15, verseId: 100 }, store);
      expect(getKhatmaMarkerVerseId('plan-1', store)).toBe(800);
    });
  });

  describe('updatePlan rules', () => {
    const at = (day: number) => ({ db: executor, now: () => localMs(2026, 1, day) });

    it('changes name, type and pace before a page is logged, and trims the name', () => {
      createPlan({ durationDays: 30, startVerseId: 1 }, { ...at(1), uuid: () => 'plan-1' });

      expect(updatePlan('plan-1', { name: '  Ramadan  ', type: 'tadabbur', durationDays: 40 }, at(2))).toMatchObject({
        id: 'plan-1',
        name: 'Ramadan',
        type: 'tadabbur',
        durationDays: 40,
        startVerseId: 1,
        endVerseId: 6236,
        startDate: '2026-01-01',
      });
      expect(updatePlan('plan-1', { name: '   ' }, at(2))?.name).toBeNull();
    });

    it('keeps the logs when name, type or pace change after a page is logged', () => {
      createPlan({ durationDays: 30, startVerseId: 1 }, { ...at(1), uuid: () => 'plan-1' });
      logPagesRead('plan-1', { date: '2026-01-01', pagesRead: 2, lastVerseId: 10 }, { ...at(1), uuid: () => 'log-1' });
      const logsBefore = listLogsForPlan('plan-1', { db: executor });

      expect(updatePlan('plan-1', { name: 'Review', type: 'review', durationDays: 50 }, at(1))).toMatchObject({
        name: 'Review',
        type: 'review',
        durationDays: 50,
      });
      expect(listLogsForPlan('plan-1', { db: executor })).toEqual(logsBefore);
    });

    it('allows a range and start change before the first page is logged', () => {
      createPlan({ durationDays: 30, startVerseId: 1 }, { ...at(1), uuid: () => 'plan-1' });

      expect(
        updatePlan('plan-1', { startVerseId: 5673, endVerseId: 6236, startDate: '2026-01-03' }, at(1)),
      ).toMatchObject({ startVerseId: 5673, endVerseId: 6236, startDate: '2026-01-03' });
    });

    it('refuses a range or start change once a page is logged, but accepts the same values', () => {
      createPlan({ durationDays: 30, startVerseId: 1 }, { ...at(1), uuid: () => 'plan-1' });
      logPagesRead('plan-1', { date: '2026-01-01', pagesRead: 2, lastVerseId: 10 }, { ...at(1), uuid: () => 'log-1' });

      expect(codeOf(() => updatePlan('plan-1', { endVerseId: 600 }, at(1)))).toBe('plan_started');
      expect(codeOf(() => updatePlan('plan-1', { startVerseId: 2 }, at(1)))).toBe('plan_started');
      expect(codeOf(() => updatePlan('plan-1', { startDate: '2026-01-02' }, at(1)))).toBe('plan_started');
      expect(updatePlan('plan-1', { startVerseId: 1, endVerseId: 6236, startDate: '2026-01-01' }, at(1))).toMatchObject({
        startVerseId: 1,
        endVerseId: 6236,
      });
    });

    it('validates the merged range, a moved start date and the duration', () => {
      createPlan({ durationDays: 30, startVerseId: 1 }, { ...at(1), uuid: () => 'plan-1' });

      expect(codeOf(() => updatePlan('plan-1', { endVerseId: 0 }, at(1)))).toBe('range_invalid');
      expect(codeOf(() => updatePlan('plan-1', { startDate: '2025-12-31' }, at(1)))).toBe('start_date_invalid');
      expect(codeOf(() => updatePlan('plan-1', { durationDays: 0 }, at(1)))).toBe('duration_invalid');
      expect(updatePlan('missing', { name: 'x' }, at(1))).toBeNull();
    });
  });

  describe('updateKhatmaPosition with several khatmas', () => {
    const at = (day: number) => ({ db: executor, now: () => localMs(2026, 1, day) });

    it('moves only the plan it is given', () => {
      createPlan({ durationDays: 30, startVerseId: 1 }, { ...at(1), uuid: () => 'plan-1' });
      createPlan({ durationDays: 30, startVerseId: 1 }, { ...at(1), uuid: () => 'plan-2' });

      updateKhatmaPosition({ planId: 'plan-2', page: 10, verseId: 500, startPage: 1 }, { ...at(1), uuid: () => 'log-2' });

      expect(listLogsForPlan('plan-1', { db: executor })).toEqual([]);
      expect(listLogsForPlan('plan-2', { db: executor })).toEqual([expect.objectContaining({ pagesRead: 10 })]);
    });

    it('refuses an ayah outside the plan range', () => {
      createPlan({ durationDays: 30, startVerseId: 50, endVerseId: 600 }, { ...at(1), uuid: () => 'plan-1' });

      expect(updateKhatmaPosition({ planId: 'plan-1', page: 2, verseId: 10, startPage: 1 }, at(1))).toEqual({
        logged: false,
        completed: false,
      });
      expect(updateKhatmaPosition({ planId: 'plan-1', page: 30, verseId: 700, startPage: 1 }, at(1))).toEqual({
        logged: false,
        completed: false,
      });
      expect(listLogsForPlan('plan-1', { db: executor })).toEqual([]);
    });

    it('completes at the last ayah of its range, and not at 6236 for a shorter range', () => {
      createPlan({ durationDays: 7, startVerseId: 1, endVerseId: 600 }, { ...at(1), uuid: () => 'plan-1' });

      expect(updateKhatmaPosition({ planId: 'plan-1', page: 604, verseId: 6236, startPage: 1 }, at(1))).toEqual({
        logged: false,
        completed: false,
      });
      expect(updateKhatmaPosition({ planId: 'plan-1', page: 20, verseId: 600, startPage: 1 }, at(1))).toEqual({
        logged: true,
        completed: true,
      });
      expect((listActivePlans({ db: executor })[0] ?? null)).toBeNull();
    });
  });
});
