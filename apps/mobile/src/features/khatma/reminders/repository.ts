import type { SqlExecutor } from '@/core/db/sql-executor';
import { openUserDb } from '@/core/db/user/open';
import type { ReminderPrayer } from '@/features/azkar/reminders/schedule';
import type { ReminderTriggerType } from '@/features/azkar/reminders/reminders-repository';

/**
 * A khatma's own reminders in `user.db.khatma_reminders` (ADR 0130 item 9). Local only (ADR 0027): no sync columns and no
 * outbox. «مسح البيانات» clears the table with the other personal tables.
 */

export type KhatmaReminder = {
  id: string;
  planId: string;
  enabled: boolean;
  triggerType: ReminderTriggerType;
  /** `HH:mm`, for a clock reminder. Null until the user picks a time: no time is ever recommended. */
  clockTime: string | null;
  /** The prayer, for a prayer-relative reminder. */
  prayer: ReminderPrayer | null;
  offsetMinutes: number | null;
  /** The ids of the notifications the last sync scheduled for this reminder. */
  notificationIds: string[];
  updatedAt: number;
};

/** What the user edits: the reminder without the plan it belongs to and the ids the sync owns. */
export type KhatmaReminderDraft = Omit<KhatmaReminder, 'planId' | 'notificationIds' | 'updatedAt'>;

/** The draft of a stored reminder: what the section and sheet edit. */
export function draftOf(reminder: KhatmaReminder): KhatmaReminderDraft {
  return {
    id: reminder.id,
    enabled: reminder.enabled,
    triggerType: reminder.triggerType,
    clockTime: reminder.clockTime,
    prayer: reminder.prayer,
    offsetMinutes: reminder.offsetMinutes,
  };
}

/** A reminder of an active khatma, with the plan fields its notification needs. */
export type ActiveKhatmaReminder = KhatmaReminder & {
  planName: string | null;
  planDurationDays: number;
  /** The khatma's start day, `YYYY-MM-DD`. */
  startDate: string;
};

export type KhatmaReminderStore = {
  db?: SqlExecutor;
  now?: () => number;
};

/** The raw row as SQL returns it (`enabled` as 0 or 1, `notification_ids` as JSON text). */
export type KhatmaReminderRow = {
  id: string;
  planId: string;
  enabled: number;
  triggerType: string;
  clockTime: string | null;
  prayer: string | null;
  offsetMinutes: number | null;
  notificationIds: string | null;
  updatedAt: number;
};

type ActiveKhatmaReminderRow = KhatmaReminderRow & {
  planName: string | null;
  planDurationDays: number;
  startDate: string;
};

const SELECT = `
  SELECT
    id,
    plan_id AS planId,
    enabled,
    trigger_type AS triggerType,
    clock_time AS clockTime,
    prayer,
    offset_minutes AS offsetMinutes,
    notification_ids AS notificationIds,
    updated_at AS updatedAt
  FROM khatma_reminders
`;

const ACTIVE_SELECT = `
  SELECT
    r.id,
    r.plan_id AS planId,
    r.enabled,
    r.trigger_type AS triggerType,
    r.clock_time AS clockTime,
    r.prayer,
    r.offset_minutes AS offsetMinutes,
    r.notification_ids AS notificationIds,
    r.updated_at AS updatedAt,
    p.name AS planName,
    p.duration_days AS planDurationDays,
    p.start_date AS startDate
  FROM khatma_reminders r
  JOIN khatma_plans p ON p.id = r.plan_id
  WHERE p.status = 'active' AND p.deleted_at IS NULL
`;

function resolveStore(store?: KhatmaReminderStore): { db: SqlExecutor; now: () => number } {
  return { db: store?.db ?? openUserDb().executor, now: store?.now ?? Date.now };
}

function parseNotificationIds(raw: string | null): string[] {
  if (raw === null) {
    return [];
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

/** Maps a stored row to the domain shape. An unknown trigger throws, like the Azkar reader. */
export function rowToKhatmaReminder(row: KhatmaReminderRow): KhatmaReminder {
  if (row.triggerType !== 'clock' && row.triggerType !== 'prayer_relative') {
    throw new Error(`Unknown khatma reminder trigger "${row.triggerType}".`);
  }
  return {
    id: row.id,
    planId: row.planId,
    enabled: row.enabled === 1,
    triggerType: row.triggerType,
    clockTime: row.clockTime,
    prayer: row.prayer as ReminderPrayer | null,
    offsetMinutes: row.offsetMinutes,
    notificationIds: parseNotificationIds(row.notificationIds),
    updatedAt: row.updatedAt,
  };
}

/** Every reminder of every khatma, in the order they were made. */
export function listKhatmaReminders(store?: KhatmaReminderStore): KhatmaReminder[] {
  const { db } = resolveStore(store);
  return db.all<KhatmaReminderRow>(`${SELECT} ORDER BY rowid`).map(rowToKhatmaReminder);
}

/** The reminders of one khatma, in the order they were made. */
export function listKhatmaRemindersForPlan(planId: string, store?: KhatmaReminderStore): KhatmaReminder[] {
  const { db } = resolveStore(store);
  return db.all<KhatmaReminderRow>(`${SELECT} WHERE plan_id = ? ORDER BY rowid`, [planId]).map(rowToKhatmaReminder);
}

/** The reminders of khatmas that are still active. Only these are ever scheduled or counted against the budget. */
export function listActiveKhatmaReminders(store?: KhatmaReminderStore): ActiveKhatmaReminder[] {
  const { db } = resolveStore(store);
  return db.all<ActiveKhatmaReminderRow>(`${ACTIVE_SELECT} ORDER BY r.rowid`).map((row) => ({
    ...rowToKhatmaReminder(row),
    planName: row.planName,
    planDurationDays: row.planDurationDays,
    startDate: row.startDate,
  }));
}

/** Inserts the reminder, or updates its choice in place when its id is already stored. The sync owns `notification_ids`. */
export function saveKhatmaReminder(planId: string, draft: KhatmaReminderDraft, store?: KhatmaReminderStore): void {
  const { db, now } = resolveStore(store);
  db.run(
    `INSERT INTO khatma_reminders
       (id, plan_id, enabled, trigger_type, clock_time, prayer, offset_minutes, notification_ids, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, NULL, ?)
     ON CONFLICT (id) DO UPDATE SET
       plan_id = excluded.plan_id,
       enabled = excluded.enabled,
       trigger_type = excluded.trigger_type,
       clock_time = excluded.clock_time,
       prayer = excluded.prayer,
       offset_minutes = excluded.offset_minutes,
       updated_at = excluded.updated_at`,
    [
      draft.id,
      planId,
      draft.enabled ? 1 : 0,
      draft.triggerType,
      draft.clockTime,
      draft.prayer,
      draft.offsetMinutes,
      now(),
    ],
  );
}

/**
 * Makes the khatma's stored reminders match `drafts`: rows whose id is not in `drafts` are deleted, the others are inserted
 * or updated. The sync (`resync.ts`) runs after this, so the notifications follow.
 */
export function saveKhatmaReminders(planId: string, drafts: readonly KhatmaReminderDraft[], store?: KhatmaReminderStore): void {
  const keep = new Set(drafts.map((draft) => draft.id));
  for (const stored of listKhatmaRemindersForPlan(planId, store)) {
    if (!keep.has(stored.id)) {
      deleteKhatmaReminder(stored.id, store);
    }
  }
  for (const draft of drafts) {
    saveKhatmaReminder(planId, draft, store);
  }
}

/** Records the notifications the last sync scheduled for a reminder. An empty list means none are pending. */
export function setKhatmaNotificationIds(id: string, ids: readonly string[], store?: KhatmaReminderStore): void {
  const { db } = resolveStore(store);
  db.run('UPDATE khatma_reminders SET notification_ids = ? WHERE id = ?', [ids.length === 0 ? null : JSON.stringify(ids), id]);
}

export function deleteKhatmaReminder(id: string, store?: KhatmaReminderStore): void {
  const { db } = resolveStore(store);
  db.run('DELETE FROM khatma_reminders WHERE id = ?', [id]);
}
