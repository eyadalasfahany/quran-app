import type { DatabaseSync } from 'node:sqlite';

import type { SqlExecutor } from '@/core/db/sql-executor';
import { openAzkarUserDb } from '../../../../jest/azkar-test-db';
import { addActivity, type RewardsStore } from '@/features/rewards/data/activity-repository';
import { METRICS } from '@/features/rewards/data/metrics';

import { readingDaysInLast } from './recent-days';

function noonOf(date: string): number {
  const [year = 0, month = 1, day = 1] = date.split('-').map(Number);
  return new Date(year, month - 1, day, 12, 0).getTime();
}

const TODAY = '2026-03-31';
const NOW = noonOf(TODAY);

describe('readingDaysInLast', () => {
  let database: DatabaseSync;
  let executor: SqlExecutor;

  beforeEach(() => {
    const opened = openAzkarUserDb();
    database = opened.database;
    executor = opened.executor;
  });

  afterEach(() => {
    database.close();
  });

  function readOn(date: string): void {
    const store: RewardsStore = { db: executor, now: () => noonOf(date) };
    addActivity(METRICS.readingDay, 1, store);
  }

  it('is zero with no reading days', () => {
    expect(readingDaysInLast(30, NOW, { db: executor, now: () => NOW })).toBe(0);
  });

  it('counts only the days inside the window, today included', () => {
    readOn('2026-03-31');
    readOn('2026-03-02');
    readOn('2026-03-01');
    readOn('2026-02-28');

    // Window of 30 days: 2 March to 31 March. 1 March and 28 February are outside it.
    expect(readingDaysInLast(30, NOW, { db: executor, now: () => NOW })).toBe(2);
  });

  it('ignores days after today', () => {
    readOn('2026-04-01');
    expect(readingDaysInLast(30, NOW, { db: executor, now: () => NOW })).toBe(0);
  });

  it('counts a window of one day as today only', () => {
    readOn('2026-03-31');
    readOn('2026-03-30');
    expect(readingDaysInLast(1, NOW, { db: executor, now: () => NOW })).toBe(1);
  });
});
