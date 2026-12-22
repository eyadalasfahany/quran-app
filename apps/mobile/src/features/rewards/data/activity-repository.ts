import { openUserDb } from '@/core/db/user/open';
import type { SqlExecutor } from '@/core/db/sql-executor';

import { METRIC_PREFIXES, METRICS, metricId } from './metrics';

/** Injectable for tests: `db` defaults to the device's user.db, `now` to the wall clock. */
export type RewardsStore = {
  db?: SqlExecutor;
  now?: () => number;
};

/** The mushaf has 604 pages (ADR 0090). */
const MUSHAF_PAGE_COUNT = 604;

function resolveStore(store?: RewardsStore): { db: SqlExecutor; now: () => number } {
  return {
    db: store?.db ?? openUserDb().executor,
    now: store?.now ?? Date.now,
  };
}

function pad2(value: number): string {
  return value < 10 ? `0${value}` : `${value}`;
}

/** The device-local calendar day of a timestamp, as 'YYYY-MM-DD'. */
export function localDateKey(ms: number): string {
  const date = new Date(ms);
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

/** Adds to one metric's total for the day. The write is one upsert, so it is safe to call from any screen. */
function upsertActivity(db: SqlExecutor, date: string, metric: string, value: number, at: number): void {
  db.run(
    `INSERT INTO activity_days (date, metric, value, updated_at)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(date, metric) DO UPDATE SET
       value = value + excluded.value,
       updated_at = excluded.updated_at`,
    [date, metric, value, at],
  );
}

/** Adds a positive whole amount to a metric for today. Anything else is ignored. */
export function addActivity(metric: string, amount: number, store?: RewardsStore): void {
  if (!Number.isInteger(amount) || amount <= 0) {
    return;
  }
  const { db, now } = resolveStore(store);
  const at = now();
  upsertActivity(db, localDateKey(at), metric, amount, at);
}

/** Sets a yes/no metric for today: its value is at least 1. */
export function markActivity(metric: string, store?: RewardsStore): void {
  const { db, now } = resolveStore(store);
  const at = now();
  db.run(
    `INSERT INTO activity_days (date, metric, value, updated_at)
     VALUES (?, ?, 1, ?)
     ON CONFLICT(date, metric) DO UPDATE SET
       value = max(value, 1),
       updated_at = excluded.updated_at`,
    [localDateKey(at), metric, at],
  );
}

/**
 * Records that a mushaf page was read, for the page-read streak and the coverage badges. A page counts once per day;
 * the day's «quran_pages» total goes up by one, and «quran_ayahs» by `ayahs`, in the same transaction, so a page is never
 * stored without its ayahs. Returns whether it counted.
 */
export function recordPageRead(page: number, store?: RewardsStore, ayahs = 0): boolean {
  if (!Number.isInteger(page) || page < 1 || page > MUSHAF_PAGE_COUNT) {
    return false;
  }
  const { db, now } = resolveStore(store);

  return db.transaction(() => {
    const at = now();
    const today = localDateKey(at);
    const existing = db.get<{ lastReadDate: string }>(
      'SELECT last_read_date AS lastReadDate FROM read_pages WHERE page = ?',
      [page],
    );
    if (existing?.lastReadDate === today) {
      return false;
    }

    db.run(
      `INSERT INTO read_pages (page, first_read_at, times_read, last_read_date)
       VALUES (?, ?, 1, ?)
       ON CONFLICT(page) DO UPDATE SET
         times_read = times_read + 1,
         last_read_date = excluded.last_read_date`,
      [page, at, today],
    );
    upsertActivity(db, today, METRICS.quranPages, 1, at);
    if (ayahs > 0) {
      upsertActivity(db, today, METRICS.quranAyahs, ayahs, at);
    }
    return true;
  });
}

/**
 * Counts one item (a hadith, a dua) the first time it is read on a day: every metric in `totals` goes up by one. The same
 * item again on the same day counts nothing, also after the app restarts, because the item's own row is stored. One
 * transaction, so the totals and the item can never disagree. Returns whether it counted.
 */
export function recordItemOnce(itemKey: string, totals: readonly string[], store?: RewardsStore): boolean {
  const { db, now } = resolveStore(store);
  const metric = metricId(METRIC_PREFIXES.item, itemKey);

  return db.transaction(() => {
    const at = now();
    const today = localDateKey(at);
    const seen = db.get<{ value: number }>('SELECT value FROM activity_days WHERE date = ? AND metric = ?', [today, metric]);
    if (seen !== undefined) {
      return false;
    }
    upsertActivity(db, today, metric, 1, at);
    for (const total of totals) {
      upsertActivity(db, today, total, 1, at);
    }
    return true;
  });
}

/** Adds one to a metric unless the day already has `limit` of it. Returns whether it counted. */
export function addActivityUpTo(metric: string, limit: number, store?: RewardsStore): boolean {
  const { db, now } = resolveStore(store);

  return db.transaction(() => {
    const at = now();
    const today = localDateKey(at);
    const row = db.get<{ value: number }>('SELECT value FROM activity_days WHERE date = ? AND metric = ?', [today, metric]);
    if ((row?.value ?? 0) >= limit) {
      return false;
    }
    upsertActivity(db, today, metric, 1, at);
    return true;
  });
}

/** The total of a metric over all days. */
export function sumMetric(metric: string, store?: RewardsStore): number {
  const { db } = resolveStore(store);
  const row = db.get<{ total: number | null }>(
    'SELECT SUM(value) AS total FROM activity_days WHERE metric = ?',
    [metric],
  );
  return row?.total ?? 0;
}

/** The best single day of a metric. */
export function maxDailyMetric(metric: string, store?: RewardsStore): number {
  const { db } = resolveStore(store);
  const row = db.get<{ best: number | null }>('SELECT MAX(value) AS best FROM activity_days WHERE metric = ?', [
    metric,
  ]);
  return row?.best ?? 0;
}

/** How many distinct metric names start with `prefix` (for example «listen_reciter:»). LIKE wildcards in the prefix match literally. */
export function countMetricsWithPrefix(prefix: string, store?: RewardsStore): number {
  const { db } = resolveStore(store);
  const escaped = prefix.replace(/[\\%_]/g, (character) => `\\${character}`);
  const row = db.get<{ count: number }>(
    "SELECT COUNT(DISTINCT metric) AS count FROM activity_days WHERE metric LIKE ? ESCAPE '\\'",
    [`${escaped}%`],
  );
  return row?.count ?? 0;
}

/** A metric's value for each day in the inclusive range `fromDate`..`toDate` (days with no row are absent). */
export function dailyValues(
  metric: string,
  fromDate: string,
  toDate: string,
  store?: RewardsStore,
): Map<string, number> {
  const { db } = resolveStore(store);
  const rows = db.all<{ date: string; value: number }>(
    'SELECT date, value FROM activity_days WHERE metric = ? AND date >= ? AND date <= ?',
    [metric, fromDate, toDate],
  );
  return new Map(rows.map((row) => [row.date, row.value]));
}

/** One stored total: a metric's value on a day. */
export type ActivityRow = { date: string; metric: string; value: number };

/**
 * Every total in the inclusive range `fromDate`..`toDate`, plus every row of `alsoMetric` whatever its date, so that the
 * first day that metric was ever recorded is known from the same query. One query, grouped by the caller in memory.
 */
export function activityRange(fromDate: string, toDate: string, alsoMetric: string, store?: RewardsStore): ActivityRow[] {
  const { db } = resolveStore(store);
  return db.all<ActivityRow>(
    `SELECT date, metric, value FROM activity_days
     WHERE date <= ? AND (date >= ? OR metric = ?)
     ORDER BY date`,
    [toDate, fromDate, alsoMetric],
  );
}

/** The days on which a metric is above zero, oldest first. */
export function datesWithMetric(metric: string, store?: RewardsStore): string[] {
  const { db } = resolveStore(store);
  return db
    .all<{ date: string }>('SELECT date FROM activity_days WHERE metric = ? AND value > 0 ORDER BY date', [metric])
    .map((row) => row.date);
}

/** Every mushaf page ever read, ascending. */
export function readPagesList(store?: RewardsStore): number[] {
  const { db } = resolveStore(store);
  return db.all<{ page: number }>('SELECT page FROM read_pages ORDER BY page').map((row) => row.page);
}

export type EarnedBadgeRow = { badgeId: string; earnedAt: number; celebrated: boolean };

export function listEarnedBadges(store?: RewardsStore): EarnedBadgeRow[] {
  const { db } = resolveStore(store);
  return db
    .all<{ badgeId: string; earnedAt: number; celebrated: number }>(
      `SELECT badge_id AS badgeId, earned_at AS earnedAt, celebrated
       FROM badges_earned
       ORDER BY earned_at, badge_id`,
    )
    .map((row) => ({ badgeId: row.badgeId, earnedAt: row.earnedAt, celebrated: row.celebrated === 1 }));
}

/**
 * Records badges as earned now. An id that is already earned is left as it is. Returns the ids that were newly
 * inserted, in the order given.
 */
export function insertEarnedBadges(ids: readonly string[], celebrated: boolean, store?: RewardsStore): string[] {
  const { db, now } = resolveStore(store);

  return db.transaction(() => {
    const at = now();
    const inserted: string[] = [];
    for (const id of ids) {
      const existing = db.get<{ badgeId: string }>('SELECT badge_id AS badgeId FROM badges_earned WHERE badge_id = ?', [
        id,
      ]);
      if (existing !== undefined) {
        continue;
      }
      db.run('INSERT OR IGNORE INTO badges_earned (badge_id, earned_at, celebrated) VALUES (?, ?, ?)', [
        id,
        at,
        celebrated ? 1 : 0,
      ]);
      inserted.push(id);
    }
    return inserted;
  });
}

/** Marks earned badges as celebrated, so their sheet is not shown again. */
export function markBadgesCelebrated(ids: readonly string[], store?: RewardsStore): void {
  const { db } = resolveStore(store);
  db.transaction(() => {
    for (const id of ids) {
      db.run('UPDATE badges_earned SET celebrated = 1 WHERE badge_id = ?', [id]);
    }
  });
}
