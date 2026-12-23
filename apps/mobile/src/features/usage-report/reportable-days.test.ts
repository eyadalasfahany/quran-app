import type { SqlExecutor } from '@/core/db/sql-executor';
import { addActivity, insertEarnedBadges, markActivity, type RewardsStore } from '@/features/rewards/data/activity-repository';
import { METRICS } from '@/features/rewards/data/metrics';
import { openRewardsUserDb } from '@/features/rewards/data/__fixtures__/rewards-fixtures';

import { dayHasActivity, reportableDays, REPORT_WINDOW_DAYS } from './reportable-days';

const TODAY = '2026-12-22';

/** Noon on a local day, so the local date key is that day in every zone. */
function noon(date: string): number {
  const [year, month, day] = date.split('-').map(Number);
  return new Date(year ?? 0, (month ?? 1) - 1, day ?? 1, 12, 0).getTime();
}

describe('reportable days', () => {
  let opened: ReturnType<typeof openRewardsUserDb>;
  let db: SqlExecutor;

  beforeEach(() => {
    opened = openRewardsUserDb();
    db = opened.executor;
  });

  afterEach(() => {
    opened.database.close();
  });

  function storeOn(date: string): RewardsStore {
    return { db, now: () => noon(date) };
  }

  const store: RewardsStore = { get db() { return db; }, now: () => noon(TODAY) };

  it('never includes today, even with activity today', () => {
    addActivity(METRICS.quranPages, 2, storeOn(TODAY));
    addActivity(METRICS.quranPages, 1, storeOn('2026-12-21'));
    expect(reportableDays(store, TODAY, null)).toEqual(['2026-12-21']);
  });

  it('keeps only days with a positive row or a badge earned that day, oldest first', () => {
    addActivity(METRICS.quranPages, 1, storeOn('2026-12-20'));
    markActivity(METRICS.readingDay, storeOn('2026-12-18'));
    insertEarnedBadges(['pages.total.1'], false, { db, now: () => noon('2026-12-19') });
    addActivity(METRICS.quranPages, 0, storeOn('2026-12-17'));
    expect(reportableDays(store, TODAY, null)).toEqual(['2026-12-18', '2026-12-19', '2026-12-20']);
  });

  it('limits the look-back to the last 14 finished days', () => {
    const edge = '2026-12-08'; // 14 days before today
    const beyond = '2026-12-07';
    expect(REPORT_WINDOW_DAYS).toBe(14);
    addActivity(METRICS.quranPages, 1, storeOn(beyond));
    addActivity(METRICS.quranPages, 1, storeOn(edge));
    expect(reportableDays(store, TODAY, null)).toEqual([edge]);
  });

  it('starts after the last reported day', () => {
    addActivity(METRICS.quranPages, 1, storeOn('2026-12-19'));
    addActivity(METRICS.quranPages, 1, storeOn('2026-12-20'));
    expect(reportableDays(store, TODAY, '2026-12-19')).toEqual(['2026-12-20']);
  });

  it('sends nothing when the clock moved back to or before the last reported day', () => {
    addActivity(METRICS.quranPages, 1, storeOn('2026-12-20'));
    expect(reportableDays(store, TODAY, TODAY)).toEqual([]);
    expect(reportableDays(store, TODAY, '2026-12-25')).toEqual([]);
  });

  it('dayHasActivity is false once the rows are gone', () => {
    addActivity(METRICS.quranPages, 1, storeOn('2026-12-20'));
    expect(dayHasActivity(store, '2026-12-20')).toBe(true);
    db.exec('DELETE FROM activity_days;');
    expect(dayHasActivity(store, '2026-12-20')).toBe(false);
  });
});
