import type { SqlExecutor } from '@/core/db/sql-executor';
import { getCategory, listCategoryIds, listCategoryUnits } from '@/features/azkar/data/content-repository';
import { SESSION_UNIT_KEY } from '@/features/azkar/data/progress';

import { insertEarnedBadges, localDateKey, type RewardsStore } from '../data/activity-repository';
import { METRIC_PREFIXES, metricId } from '../data/metrics';
import type { FlagStore } from './flags';
import { sessionDailyLimit } from '../recording/azkar';

type Progress = { scope: string; period: string; item: string; at: number };

/**
 * The local day of each completed period of one session category, one entry per completion. A session completes when its
 * «إتمام» marker is set, or when every unit of it is complete in the same period (the rule the live recorder uses).
 */
function completionDays(db: SqlExecutor, categoryId: string, unitKeys: readonly string[]): string[] {
  const rows = db.all<Progress>(
    `SELECT scope_key AS scope, period_key AS period, item_key AS item, completed_at AS at
     FROM azkar_progress WHERE scope_key = ? AND completed_at IS NOT NULL`,
    [`category:${categoryId}`],
  );
  const periods = new Map<string, Map<string, number>>();
  for (const row of rows) {
    const items = periods.get(row.period) ?? new Map<string, number>();
    items.set(row.item, row.at);
    periods.set(row.period, items);
  }

  const days: string[] = [];
  for (const items of periods.values()) {
    const times: number[] = [];
    const marker = items.get(SESSION_UNIT_KEY);
    if (marker !== undefined) {
      times.push(marker);
    }
    if (unitKeys.length > 0 && unitKeys.every((key) => items.has(key))) {
      times.push(Math.max(...unitKeys.map((key) => items.get(key) ?? 0)));
    }
    if (times.length > 0) {
      days.push(localDateKey(Math.min(...times)));
    }
  }
  return days;
}

/**
 * Writes each past session completion into the activity log, once per day and as the live recorder counts it (at most
 * `sessionDailyLimit` a day). The write raises a day's value to the count and never lowers it, so running it again writes
 * nothing new. One transaction.
 */
export function backfillAzkarSessions(input: { db: SqlExecutor; contentDb: SqlExecutor; now: number }): void {
  const { db, contentDb, now } = input;
  db.transaction(() => {
    for (const categoryId of listCategoryIds(contentDb)) {
      const category = getCategory(contentDb, categoryId);
      if (category === undefined || category.kind !== 'session') {
        continue;
      }
      const unitKeys = listCategoryUnits(contentDb, categoryId, 'ar').map((unit) => unit.unitKey);
      const perDay = new Map<string, number>();
      for (const day of completionDays(db, categoryId, unitKeys)) {
        perDay.set(day, (perDay.get(day) ?? 0) + 1);
      }
      const metric = metricId(METRIC_PREFIXES.azkarSession, categoryId);
      const limit = sessionDailyLimit(categoryId);
      for (const [day, count] of perDay) {
        db.run(
          `INSERT INTO activity_days (date, metric, value, updated_at) VALUES (?, ?, ?, ?)
           ON CONFLICT(date, metric) DO UPDATE SET value = max(value, excluded.value), updated_at = excluded.updated_at`,
          [day, metric, Math.min(count, limit), now],
        );
      }
    }
  });
}

export type BackfillInput = {
  db: SqlExecutor;
  contentDb: SqlExecutor;
  now: number;
  flags: FlagStore;
  /** The badges the person has earned and that are not stored yet, computed from the data as it is now. */
  evaluate: () => string[];
};

/**
 * Runs the first-launch backfill once. Each step is safe to repeat after a crash:
 * 1. the past Azkar sessions are written (idempotent, see `backfillAzkarSessions`);
 * 2. the badges to grant are listed in MMKV, once (a rerun reads the same list, so nothing is re-evaluated);
 * 3. they are stored as already celebrated (one transaction, skipping any already stored);
 * 4. the summary count is stored, then the done flag, then the list is cleared.
 * Returns how many badges were granted (0 when nothing was earned, or when it had already run).
 */
export function runBackfill(input: BackfillInput): number {
  const { db, contentDb, now, flags } = input;
  if (flags.isDone()) {
    // A crash after the done flag left the list behind: it is no longer needed.
    flags.clearPending();
    return 0;
  }
  backfillAzkarSessions({ db, contentDb, now });
  let pending = flags.getPending();
  if (pending === undefined) {
    pending = input.evaluate();
    flags.setPending(pending);
  }
  const store: RewardsStore = { db, now: () => now };
  insertEarnedBadges(pending, true, store);
  flags.setCount(pending.length);
  flags.markDone();
  flags.clearPending();
  return pending.length;
}
