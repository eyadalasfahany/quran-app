import type { SqlExecutor } from '@/core/db/sql-executor';
import { openUserDb } from '@/core/db/user/open';
import { METRICS } from '@/features/rewards/data/metrics';

import { KNOWN_METRICS } from './known';
import { notifyMuhasaba } from './store';

/** Injectable for tests: `db` defaults to the device's user.db, `now` to the clock. */
export type MuhasabaStore = { db?: SqlExecutor; now?: () => number };

const dbOf = (store?: MuhasabaStore) => store?.db ?? openUserDb().executor;

/** Saves the person's own tick for a day. It replaces the one before it. */
export function setMark(date: string, itemKey: string, done: boolean, store?: MuhasabaStore): void {
  dbOf(store).run(
    `INSERT INTO muhasaba_days (date, item_key, done, updated_at) VALUES (?, ?, ?, ?)
     ON CONFLICT(date, item_key) DO UPDATE SET done = excluded.done, updated_at = excluded.updated_at`,
    [date, itemKey, done ? 1 : 0, (store?.now ?? Date.now)()],
  );
  notifyMuhasaba();
}

/** The person's ticks for each day of a range, by deed. */
export function marksBetween(from: string, to: string, store?: MuhasabaStore): Map<string, Map<string, boolean>> {
  const rows = dbOf(store).all<{ date: string; itemKey: string; done: number }>(
    'SELECT date, item_key AS itemKey, done FROM muhasaba_days WHERE date >= ? AND date <= ?',
    [from, to],
  );
  const days = new Map<string, Map<string, boolean>>();
  for (const row of rows) {
    const day = days.get(row.date) ?? new Map<string, boolean>();
    day.set(row.itemKey, row.done === 1);
    days.set(row.date, day);
  }
  return days;
}

/** The first day the person ticked anything, or null. */
export function firstMarkedDay(store?: MuhasabaStore): string | null {
  return dbOf(store).get<{ date: string | null }>('SELECT MIN(date) AS date FROM muhasaba_days')?.date ?? null;
}

/**
 * What the app recorded on each day of a range, for the deeds it can know: finished Azkar, duas, salawat, Surat al-Kahf and
 * the pages read. The pages are the mushaf's own count or the khatma's log, whichever is more.
 */
export function totalsBetween(from: string, to: string, store?: MuhasabaStore): Map<string, Map<string, number>> {
  const db = dbOf(store);
  const rows = db.all<{ date: string; metric: string; value: number }>(
    `SELECT date, metric, value FROM activity_days
     WHERE date >= ? AND date <= ? AND metric IN (${KNOWN_METRICS.map(() => '?').join(', ')})`,
    [from, to, ...KNOWN_METRICS],
  );
  const khatma = db.all<{ date: string; pages: number }>(
    'SELECT date, MAX(pages_read) AS pages FROM khatma_logs WHERE date >= ? AND date <= ? AND deleted_at IS NULL GROUP BY date',
    [from, to],
  );
  const days = new Map<string, Map<string, number>>();
  const add = (date: string, metric: string, value: number) => {
    const day = days.get(date) ?? new Map<string, number>();
    day.set(metric, Math.max(day.get(metric) ?? 0, value));
    days.set(date, day);
  };
  rows.forEach((row) => add(row.date, row.metric, row.value));
  khatma.forEach((row) => add(row.date, METRICS.quranPages, row.pages));
  return days;
}
