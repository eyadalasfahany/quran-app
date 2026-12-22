import type { DatabaseSync } from 'node:sqlite';

import type { SqlExecutor } from '@/core/db/sql-executor';

import { openAzkarUserDb } from '../../../../jest/azkar-test-db';
import { recordItemOnce } from '../data/activity-repository';
import { METRICS } from '../data/metrics';
import { ActivityBuffer, FLUSH_DELAY_MS } from './buffer';

const JAN_5_LATE = new Date(2026, 0, 5, 23, 59).getTime();
const JAN_6_EARLY = new Date(2026, 0, 6, 0, 1).getTime();
const JAN_6_NOON = new Date(2026, 0, 6, 12, 0).getTime();

describe('ActivityBuffer', () => {
  let database: DatabaseSync;
  let executor: SqlExecutor;
  let now: number;
  let buffer: ActivityBuffer;

  beforeEach(() => {
    jest.useFakeTimers();
    const opened = openAzkarUserDb();
    database = opened.database;
    executor = opened.executor;
    now = JAN_6_NOON;
    buffer = new ActivityBuffer({ store: { db: executor }, clock: () => now });
  });

  afterEach(() => {
    buffer.drop();
    database.close();
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  function totalOf(metric: string): number {
    const row = database.prepare('SELECT SUM(value) AS total FROM activity_days WHERE metric = ?').get(metric) as
      | { total: number | null }
      | undefined;
    return row?.total ?? 0;
  }

  function rowsOf(metric: string): { date: string; value: number }[] {
    return database
      .prepare('SELECT date, value FROM activity_days WHERE metric = ? ORDER BY date')
      .all(metric) as { date: string; value: number }[];
  }

  it('does not touch the database on the tap', () => {
    const run = jest.spyOn(executor, 'run');
    buffer.report(METRICS.sibhaTaps);
    buffer.reportOncePerDay(METRICS.sibhaTarget);
    expect(run).not.toHaveBeenCalled();
    expect(totalOf(METRICS.sibhaTaps)).toBe(0);
  });

  it('writes 1.5 s after the first unsaved report, not before', () => {
    buffer.report(METRICS.sibhaTaps, 2);
    jest.advanceTimersByTime(FLUSH_DELAY_MS - 1);
    expect(totalOf(METRICS.sibhaTaps)).toBe(0);
    jest.advanceTimersByTime(1);
    expect(totalOf(METRICS.sibhaTaps)).toBe(2);
  });

  it('writes many taps of one metric in one flush', () => {
    const run = jest.spyOn(executor, 'run');
    for (let index = 0; index < 25; index += 1) {
      buffer.report(METRICS.sibhaTaps);
    }
    jest.advanceTimersByTime(FLUSH_DELAY_MS);
    expect(run).toHaveBeenCalledTimes(1);
    expect(totalOf(METRICS.sibhaTaps)).toBe(25);
  });

  it('writes at once when flushed, as on leaving the foreground', () => {
    buffer.report(METRICS.duaRead);
    buffer.flush();
    expect(totalOf(METRICS.duaRead)).toBe(1);
    jest.advanceTimersByTime(FLUSH_DELAY_MS);
    expect(totalOf(METRICS.duaRead)).toBe(1);
  });

  it('ignores amounts that are not positive whole numbers', () => {
    buffer.report(METRICS.sibhaTaps, 0);
    buffer.report(METRICS.sibhaTaps, -3);
    buffer.report(METRICS.sibhaTaps, 1.5);
    buffer.flush();
    expect(database.prepare('SELECT COUNT(*) AS count FROM activity_days').get()).toEqual({ count: 0 });
  });

  it('writes the day before a midnight to its own day', () => {
    now = JAN_5_LATE;
    buffer.report(METRICS.quranAyahs, 2);
    now = JAN_6_EARLY;
    buffer.report(METRICS.quranAyahs, 3);
    expect(rowsOf(METRICS.quranAyahs)).toEqual([{ date: '2026-01-05', value: 2 }]);
    jest.advanceTimersByTime(FLUSH_DELAY_MS);
    expect(rowsOf(METRICS.quranAyahs)).toEqual([
      { date: '2026-01-05', value: 2 },
      { date: '2026-01-06', value: 3 },
    ]);
  });

  it('writes a timer flush from before midnight to the day it was reported on', () => {
    now = JAN_5_LATE;
    buffer.report(METRICS.quranAyahs, 4);
    now = JAN_6_EARLY;
    jest.advanceTimersByTime(FLUSH_DELAY_MS);
    expect(rowsOf(METRICS.quranAyahs)).toEqual([{ date: '2026-01-05', value: 4 }]);
  });

  it('marks a yes/no metric for the day once', () => {
    buffer.reportOncePerDay(METRICS.sibhaTarget);
    buffer.reportOncePerDay(METRICS.sibhaTarget);
    buffer.flush();
    expect(rowsOf(METRICS.sibhaTarget)).toEqual([{ date: '2026-01-06', value: 1 }]);
  });

  it('runs a deferred task on the flush with the time it was queued', () => {
    const seen: number[] = [];
    buffer.defer((store) => {
      seen.push(store.now?.() ?? -1);
      return false;
    });
    now = JAN_6_NOON + 60_000;
    buffer.flush();
    expect(seen).toEqual([JAN_6_NOON]);
  });

  it('tells the listeners after a flush that wrote something, and not after an empty one', () => {
    const listener = jest.fn();
    const unsubscribe = buffer.subscribe(listener);
    buffer.flush();
    expect(listener).not.toHaveBeenCalled();
    buffer.report(METRICS.hadithRead);
    buffer.flush();
    expect(listener).toHaveBeenCalledTimes(1);
    unsubscribe();
    buffer.report(METRICS.hadithRead);
    buffer.flush();
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('does not tell the listeners when a task wrote nothing', () => {
    const listener = jest.fn();
    buffer.subscribe(listener);
    buffer.defer(() => false);
    buffer.flush();
    expect(listener).not.toHaveBeenCalled();
  });

  it('keeps a failed batch for the next flush: a database that fails once loses nothing and doubles nothing', () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    const run = jest.spyOn(executor, 'run');
    run.mockImplementationOnce(() => {
      throw new Error('database is locked');
    });
    buffer.report(METRICS.sibhaTaps, 3);
    buffer.reportOncePerDay(METRICS.sibhaTarget);
    buffer.defer(() => recordItemOnce('hadith:x:1', [METRICS.hadithRead], { db: executor, now: () => JAN_6_NOON }));
    expect(() => buffer.flush()).not.toThrow();
    // The batch failed and rolled back; the task ran on its own and wrote its item once.
    expect(totalOf(METRICS.sibhaTaps)).toBe(0);
    expect(totalOf(METRICS.hadithRead)).toBe(1);
    expect(warn).not.toHaveBeenCalled();

    jest.advanceTimersByTime(FLUSH_DELAY_MS);
    expect(totalOf(METRICS.sibhaTaps)).toBe(3);
    expect(rowsOf(METRICS.sibhaTarget)).toEqual([{ date: '2026-01-06', value: 1 }]);

    buffer.flush();
    jest.advanceTimersByTime(FLUSH_DELAY_MS * 3);
    expect(totalOf(METRICS.sibhaTaps)).toBe(3);
    expect(totalOf(METRICS.hadithRead)).toBe(1);
  });

  it('retries a failed batch on the day it was reported, even after midnight', () => {
    jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    const run = jest.spyOn(executor, 'run');
    run.mockImplementationOnce(() => {
      throw new Error('database is locked');
    });
    now = JAN_5_LATE;
    buffer.report(METRICS.quranAyahs, 2);
    buffer.flush();
    now = JAN_6_EARLY;
    jest.advanceTimersByTime(FLUSH_DELAY_MS);
    expect(rowsOf(METRICS.quranAyahs)).toEqual([{ date: '2026-01-05', value: 2 }]);
  });

  it('gives up after three attempts: it logs once and drops the batch', () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    jest.spyOn(executor, 'run').mockImplementation(() => {
      throw new Error('database is gone');
    });
    buffer.report(METRICS.hadithRead);
    buffer.flush(); // attempt 1 fails: kept
    jest.advanceTimersByTime(FLUSH_DELAY_MS); // attempt 2 fails: kept
    expect(warn).not.toHaveBeenCalled();
    buffer.flush(); // attempt 3 fails: logged and dropped
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledWith('Activity was not recorded.', expect.any(Error));
    jest.restoreAllMocks();
    jest.advanceTimersByTime(FLUSH_DELAY_MS * 5);
    expect(totalOf(METRICS.hadithRead)).toBe(0);
  });

  it('retries a task that throws, one task at a time, and runs it no more than it must', () => {
    jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    const seen: string[] = [];
    let failed = false;
    buffer.defer(() => {
      seen.push('first');
      return true;
    });
    buffer.defer(() => {
      seen.push('second');
      if (!failed) {
        failed = true;
        throw new Error('page write failed');
      }
      return true;
    });
    buffer.flush();
    expect(seen).toEqual(['first', 'second']);
    jest.advanceTimersByTime(FLUSH_DELAY_MS);
    expect(seen).toEqual(['first', 'second', 'second']);
    buffer.flush();
    expect(seen).toEqual(['first', 'second', 'second']);
  });

  it('drops what is pending without writing it', () => {
    buffer.report(METRICS.duaRead);
    buffer.reportOncePerDay(METRICS.sibhaTarget);
    buffer.drop();
    jest.advanceTimersByTime(FLUSH_DELAY_MS * 2);
    expect(totalOf(METRICS.duaRead)).toBe(0);
    expect(rowsOf(METRICS.sibhaTarget)).toEqual([]);
  });
});
