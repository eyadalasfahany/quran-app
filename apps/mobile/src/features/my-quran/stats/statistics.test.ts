import type { DatabaseSync } from 'node:sqlite';

import type { SqlExecutor } from '@/core/db/sql-executor';
import { openAzkarUserDb } from '../../../../jest/azkar-test-db';
import { addActivity, markActivity, type RewardsStore } from '@/features/rewards/data/activity-repository';
import { METRIC_PREFIXES, METRICS, metricId } from '@/features/rewards/data/metrics';

import { buildStatistics } from './statistics';

/** Local noon of a 'YYYY-MM-DD' day, so the device's zone never moves it to another day. */
function noonOf(date: string): number {
  const [year = 0, month = 1, day = 1] = date.split('-').map(Number);
  return new Date(year, month - 1, day, 12, 0).getTime();
}

/** The clock reads `today` at noon. */
const TODAY = '2026-01-07';
const NOW = noonOf(TODAY);

describe('buildStatistics', () => {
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

  function writeOn(date: string, metric: string, amount: number): void {
    const store: RewardsStore = { db: executor, now: () => noonOf(date) };
    addActivity(metric, amount, store);
  }

  function readOn(date: string, metric: string): void {
    markActivity(metric, { db: executor, now: () => noonOf(date) });
  }

  const storeNow: RewardsStore = { get db() { return executor; }, now: () => NOW };

  it('returns an empty statistics for a first day of use with no data', () => {
    const stats = buildStatistics({ db: executor, now: () => NOW }, 'week', NOW);
    expect(stats.today).toEqual({ pages: 0, readSeconds: null });
    expect(stats.pages.total).toBe(0);
    expect(stats.readSeconds.total).toBeNull();
    expect(stats.figures).toEqual({ pages: 0, ayahs: 0, readSeconds: null, daysRead: 0 });
    expect(stats.week).toHaveLength(7);
    expect(stats.week.every((day) => !day.read)).toBe(true);
    expect(stats.pages.comparison).toBeNull();
  });

  it('gives the week its seven days, Saturday first, with reading days and future days marked', () => {
    readOn('2026-01-03', METRICS.readingDay);
    readOn('2026-01-05', METRICS.readingDay);
    const stats = buildStatistics({ db: executor, now: () => NOW }, 'week', NOW);
    expect(stats.week.map((day) => [day.date, day.read, day.future])).toEqual([
      ['2026-01-03', true, false],
      ['2026-01-04', false, false],
      ['2026-01-05', true, false],
      ['2026-01-06', false, false],
      ['2026-01-07', false, false],
      ['2026-01-08', false, true],
      ['2026-01-09', false, true],
    ]);
  });

  it('counts days read with the same metric as the streak engine, and figures under the chart', () => {
    writeOn('2026-01-03', METRICS.quranPages, 4);
    writeOn('2026-01-03', METRICS.quranAyahs, 30);
    readOn('2026-01-03', METRICS.readingDay);
    writeOn('2026-01-05', METRICS.quranPages, 2);
    writeOn('2026-01-05', METRICS.quranAyahs, 11);
    readOn('2026-01-05', METRICS.readingDay);
    const stats = buildStatistics({ db: executor, now: () => NOW }, 'week', NOW);
    expect(stats.figures).toEqual({ pages: 6, ayahs: 41, readSeconds: null, daysRead: 2 });
    expect(stats.pages.total).toBe(6);
    expect(stats.today.pages).toBe(0);
  });

  it('reads reading time as unknown before the first recorded second, and as a number after it', () => {
    writeOn('2026-01-05', METRICS.quranReadSeconds, 120);
    const stats = buildStatistics({ db: executor, now: () => NOW }, 'week', NOW);
    // Week of 3 to 9 January: the 3rd and 4th are before the first second (unknown); the 5th has 120; the 6th and today are known zeros.
    expect(stats.readSeconds.buckets.map((bar) => bar.value)).toEqual([null, null, 120, 0, 0, null, null]);
    expect(stats.readSeconds.total).toBe(120);
    expect(stats.today.readSeconds).toBe(0);
    expect(stats.figures.readSeconds).toBe(120);
  });

  it('keeps a comparison null when the earlier stretch has reading time unknown', () => {
    writeOn('2026-01-05', METRICS.quranReadSeconds, 120);
    const stats = buildStatistics({ db: executor, now: () => NOW }, 'week', NOW);
    expect(stats.readSeconds.comparison).toBeNull();
  });

  it('compares this week so far with the same days of last week when both have data', () => {
    writeOn('2025-12-28', METRICS.quranPages, 9);
    writeOn('2026-01-05', METRICS.quranPages, 3);
    const stats = buildStatistics({ db: executor, now: () => NOW }, 'week', NOW);
    expect(stats.pages.comparison).toEqual({ current: 3, previous: 9 });
  });

  it('sums listening, tasbih, Azkar sessions, hadith and duas for the period', () => {
    writeOn('2026-01-02', METRICS.quranListenSeconds, 50);
    writeOn('2026-01-05', METRICS.quranListenSeconds, 70);
    writeOn('2026-01-05', METRICS.sibhaTaps, 33);
    writeOn('2026-01-05', metricId(METRIC_PREFIXES.azkarSession, 'morning'), 1);
    writeOn('2026-01-06', metricId(METRIC_PREFIXES.azkarSession, 'evening'), 1);
    writeOn('2026-01-06', METRICS.hadithRead, 2);
    writeOn('2026-01-06', METRICS.duaRead, 1);
    const stats = buildStatistics({ db: executor, now: () => NOW }, 'month', NOW);
    expect(stats.totals).toEqual({ listenSeconds: 120, azkarSessions: 2, tasbih: 33, hadith: 2, duas: 1 });
    expect(stats.listenSeconds.total).toBe(120);
    expect(stats.tasbih.total).toBe(33);
  });

  it('builds a year with one bar per month, and all from the first recorded day', () => {
    writeOn('2025-11-20', METRICS.quranPages, 5);
    const all = buildStatistics({ db: executor, now: () => NOW }, 'all', NOW);
    expect(all.range).toEqual({ start: '2025-11-20', end: TODAY });
    expect(all.pages.buckets.map((bar) => bar.key)).toEqual(['2025-11', '2025-12', '2026-01']);
    expect(all.pages.comparison).toBeNull();
    const year = buildStatistics({ db: executor, now: () => NOW }, 'year', NOW);
    expect(year.pages.buckets).toHaveLength(12);
    expect(year.pages.buckets[11]?.future).toBe(true);
    expect(year.pages.buckets[11]?.value).toBeNull();
  });

  it('is DST safe: a month across the spring change has one bar per calendar day', () => {
    writeOn('2026-03-29', METRICS.quranPages, 1);
    const stats = buildStatistics({ db: executor, now: () => noonOf('2026-03-31') }, 'month', noonOf('2026-03-31'));
    expect(stats.pages.buckets).toHaveLength(31);
    expect(stats.pages.total).toBe(1);
  });

  it('includes the whole of a February in a leap year and its month end', () => {
    writeOn('2028-02-29', METRICS.quranPages, 2);
    const stats = buildStatistics({ db: executor, now: () => noonOf('2028-02-29') }, 'month', noonOf('2028-02-29'));
    expect(stats.pages.buckets).toHaveLength(29);
    expect(stats.pages.total).toBe(2);
    expect(stats.pages.comparison).toBeNull();
  });

  it('reads a clear-cut week over the new year', () => {
    writeOn('2026-12-27', METRICS.quranPages, 4);
    const stats = buildStatistics({ db: executor, now: () => noonOf('2027-01-01') }, 'week', noonOf('2027-01-01'));
    expect(stats.week[0]?.date).toBe('2026-12-26');
    expect(stats.pages.total).toBe(4);
  });

  it('prints the time for three years of synthetic data (a few ms expected)', () => {
    const start = Date.UTC(2024, 0, 1);
    for (let index = 0; index < 1096; index += 1) {
      const date = new Date(start + index * 86_400_000).toISOString().slice(0, 10);
      writeOn(date, METRICS.quranPages, 3);
      writeOn(date, METRICS.quranAyahs, 20);
      writeOn(date, METRICS.quranReadSeconds, 300);
      readOn(date, METRICS.readingDay);
      writeOn(date, METRICS.quranListenSeconds, 60);
      writeOn(date, METRICS.sibhaTaps, 40);
      writeOn(date, metricId(METRIC_PREFIXES.azkarSession, 'morning'), 1);
    }
    const timings: Record<string, number> = {};
    for (const period of ['week', 'month', 'year', 'all'] as const) {
      const begin = performance.now();
      const stats = buildStatistics(storeNow, period, NOW);
      timings[period] = Math.round((performance.now() - begin) * 100) / 100;
      expect(stats.pages.total).not.toBeNull();
    }
    console.log('buildStatistics on 3 years of synthetic data (ms):', JSON.stringify(timings));
    expect(Math.max(...Object.values(timings))).toBeLessThan(500);
  });
});
