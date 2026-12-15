import type { SqlExecutor } from '@/core/db/sql-executor';
import { openUserDb } from '@/core/db/user/open';

import type { DayPages } from './types';

/** The Hafs Madinah mushaf has 604 pages (ADR 0116). */
export const MUSHAF_PAGE_COUNT = 604;

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Sets the pages the reader entered for a local day (ADR 0116, amended): one total per day, replaced each time, never
 * added to. 0 removes the day's row. Invalid input is rejected.
 */
export function setDayPages(input: { date: string; pages: number; now: number }, db?: SqlExecutor): void {
  const { date, pages, now } = input;
  if (!DATE_PATTERN.test(date)) {
    throw new Error(`Invalid local date: ${date}`);
  }
  if (!Number.isInteger(pages) || pages < 0 || pages > MUSHAF_PAGE_COUNT) {
    throw new Error(`Invalid page count: ${pages}`);
  }
  const executor = db ?? openUserDb().executor;
  if (pages === 0) {
    executor.run('DELETE FROM reading_log WHERE date = ?', [date]);
    return;
  }
  executor.run(
    'INSERT INTO reading_log (date, pages, updated_at) VALUES (?, ?, ?) ON CONFLICT(date) DO UPDATE SET pages = excluded.pages, updated_at = excluded.updated_at',
    [date, pages, now],
  );
}

/** Pages entered per local day, oldest first. Days with 0 pages have no row. */
export function listReadingDays(db?: SqlExecutor): DayPages[] {
  const executor = db ?? openUserDb().executor;
  return executor.all<DayPages>('SELECT date, pages FROM reading_log ORDER BY date');
}
