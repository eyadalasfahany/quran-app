import type { DatabaseSync } from 'node:sqlite';

import type { SqlExecutor } from '@/core/db/sql-executor';
import { storage, storageKeys } from '@/core/storage/mmkv';
import { timesFor } from '@/features/salah/data/prayer-times';

import { openAzkarUserDb } from '../../../../jest/azkar-test-db';

import { METRICS } from './metrics';
import { chooseCreditDay, creditReading, isBeforeDhuhr } from './reading-credit';
import type { PauseRange } from './streak';

type Opened = { database: DatabaseSync; executor: SqlExecutor };

const MAKKAH = { lat: 21.4225, lng: 39.8262 };

/** A local time on 10 March 2026 (the test "today"). */
function localAt(hour: number, minute = 0, day = 10, month = 2, year = 2026): Date {
  return new Date(year, month, day, hour, minute);
}

describe('isBeforeDhuhr', () => {
  it('reads 11:59 as before Dhuhr and 12:00 as not, with no location', () => {
    expect(isBeforeDhuhr(localAt(11, 59), null)).toBe(true);
    expect(isBeforeDhuhr(localAt(12, 0), null)).toBe(false);
  });

  it('reads the time before the local noon cut-off on a daylight-saving change day', () => {
    expect(isBeforeDhuhr(localAt(11, 59, 8), null)).toBe(true);
    expect(isBeforeDhuhr(localAt(12, 0, 8), null)).toBe(false);
  });

  it('compares with the day’s Dhuhr when there is a location', () => {
    const dhuhr = timesFor(localAt(12, 0), MAKKAH).dhuhr;
    expect(isBeforeDhuhr(new Date(dhuhr.getTime() - 60_000), MAKKAH)).toBe(true);
    expect(isBeforeDhuhr(new Date(dhuhr.getTime()), MAKKAH)).toBe(false);
  });
});

describe('chooseCreditDay', () => {
  const today = '2026-03-10';
  const yesterday = '2026-03-09';

  function choose(
    credited: string[],
    overrides: { beforeDhuhr?: boolean; pauses?: PauseRange[]; today?: string } = {},
  ) {
    return chooseCreditDay({
      today: overrides.today ?? today,
      beforeDhuhr: overrides.beforeDhuhr ?? false,
      credited: new Set(credited),
      pauses: overrides.pauses ?? [],
    });
  }

  it('counts today when today is already credited', () => {
    expect(choose([today, yesterday], { beforeDhuhr: true })).toEqual({ date: today, makeup: false });
  });

  it('counts an empty history for today', () => {
    expect(choose([], { beforeDhuhr: true })).toEqual({ date: today, makeup: false });
  });

  it('makes up yesterday before Dhuhr when the streak was alive the day before yesterday', () => {
    expect(choose(['2026-03-06', '2026-03-07', '2026-03-08'], { beforeDhuhr: true })).toEqual({
      date: yesterday,
      makeup: true,
    });
  });

  it('counts today after Dhuhr even when yesterday is missing', () => {
    expect(choose(['2026-03-06', '2026-03-07', '2026-03-08'], { beforeDhuhr: false })).toEqual({
      date: today,
      makeup: false,
    });
  });

  it('counts today when yesterday was read', () => {
    expect(choose([yesterday, '2026-03-08'], { beforeDhuhr: true })).toEqual({ date: today, makeup: false });
  });

  it('counts today when yesterday is paused', () => {
    expect(
      choose(['2026-03-07', '2026-03-08'], { beforeDhuhr: true, pauses: [{ from: yesterday, to: yesterday }] }),
    ).toEqual({ date: today, makeup: false });
  });

  it('makes up yesterday when the day before yesterday is paused back to a read day', () => {
    expect(
      choose(['2026-03-07'], { beforeDhuhr: true, pauses: [{ from: '2026-03-08', to: '2026-03-08' }] }),
    ).toEqual({ date: yesterday, makeup: true });
  });

  it('counts today when two days are missed, even before Dhuhr', () => {
    expect(choose(['2026-03-05', '2026-03-06', '2026-03-07'], { beforeDhuhr: true })).toEqual({
      date: today,
      makeup: false,
    });
  });
});

describe('creditReading', () => {
  let opened: Opened;

  beforeEach(() => {
    opened = openAzkarUserDb();
    storage.remove(storageKeys.rewards.pauses);
  });

  afterEach(() => {
    storage.remove(storageKeys.rewards.pauses);
    opened.database.close();
    jest.restoreAllMocks();
  });

  function storeAt(ms: number, coords: { lat: number; lng: number } | null = null) {
    return { db: opened.executor, now: () => ms, coords };
  }

  function markReadingDays(dates: string[]) {
    for (const date of dates) {
      opened.executor.run('INSERT INTO activity_days (date, metric, value, updated_at) VALUES (?, ?, 1, 0)', [
        date,
        METRICS.readingDay,
      ]);
    }
  }

  function rowsFor(metric: string): { date: string; value: number }[] {
    return opened.database
      .prepare('SELECT date, value FROM activity_days WHERE metric = ? ORDER BY date')
      .all(metric) as { date: string; value: number }[];
  }

  it('credits today on an empty history', () => {
    const result = creditReading(storeAt(localAt(9).getTime()));
    expect(result).toEqual({ date: '2026-03-10', makeup: false });
    expect(rowsFor(METRICS.readingDay)).toEqual([{ date: '2026-03-10', value: 1 }]);
    expect(rowsFor(METRICS.readingMakeup)).toEqual([]);
  });

  it('makes up yesterday before Dhuhr and writes the makeup metric too', () => {
    markReadingDays(['2026-03-06', '2026-03-07', '2026-03-08']);
    const result = creditReading(storeAt(localAt(9).getTime()));
    expect(result).toEqual({ date: '2026-03-09', makeup: true });
    expect(rowsFor(METRICS.readingDay)).toEqual([
      { date: '2026-03-06', value: 1 },
      { date: '2026-03-07', value: 1 },
      { date: '2026-03-08', value: 1 },
      { date: '2026-03-09', value: 1 },
    ]);
    expect(rowsFor(METRICS.readingMakeup)).toEqual([{ date: '2026-03-09', value: 1 }]);
  });

  it('counts today after Dhuhr, with no makeup', () => {
    markReadingDays(['2026-03-06', '2026-03-07', '2026-03-08']);
    expect(creditReading(storeAt(localAt(12, 30).getTime()))).toEqual({ date: '2026-03-10', makeup: false });
    expect(rowsFor(METRICS.readingMakeup)).toEqual([]);
  });

  it('uses the location Dhuhr when a location is saved', () => {
    markReadingDays(['2026-03-06', '2026-03-07', '2026-03-08']);
    const dhuhr = timesFor(localAt(12), MAKKAH).dhuhr.getTime();
    expect(creditReading(storeAt(dhuhr - 60_000, MAKKAH))).toEqual({ date: '2026-03-09', makeup: true });

    opened.executor.run('DELETE FROM activity_days');
    markReadingDays(['2026-03-06', '2026-03-07', '2026-03-08']);
    expect(creditReading(storeAt(dhuhr, MAKKAH))).toEqual({ date: '2026-03-10', makeup: false });
  });

  it('does not make up two missed days', () => {
    markReadingDays(['2026-03-05', '2026-03-06', '2026-03-07']);
    expect(creditReading(storeAt(localAt(9).getTime()))).toEqual({ date: '2026-03-10', makeup: false });
    expect(rowsFor(METRICS.readingMakeup)).toEqual([]);
  });

  it('does not make up a day that is paused', () => {
    markReadingDays(['2026-03-07', '2026-03-08']);
    storage.set(storageKeys.rewards.pauses, JSON.stringify([{ from: '2026-03-09', to: '2026-03-09' }]));
    expect(creditReading(storeAt(localAt(9).getTime()))).toEqual({ date: '2026-03-10', makeup: false });
  });

  it('keeps a second reading on the same day from counting twice', () => {
    const first = creditReading(storeAt(localAt(9).getTime()));
    const second = creditReading(storeAt(localAt(10).getTime()));
    expect(first).toEqual(second);
    expect(rowsFor(METRICS.readingDay)).toEqual([{ date: '2026-03-10', value: 1 }]);
  });

  it('keeps one credit when the same local date repeats after a time zone change', () => {
    creditReading(storeAt(localAt(9).getTime()));
    const repeated = creditReading(storeAt(localAt(9, 30).getTime()));
    expect(repeated).toEqual({ date: '2026-03-10', makeup: false });
    expect(rowsFor(METRICS.readingDay)).toEqual([{ date: '2026-03-10', value: 1 }]);
  });

  it('credits the right local day across a daylight-saving change', () => {
    markReadingDays(['2026-03-06', '2026-03-07']);
    expect(creditReading(storeAt(localAt(11, 0, 8).getTime()))).toEqual({ date: '2026-03-08', makeup: false });
    expect(creditReading(storeAt(localAt(11, 0, 9).getTime()))).toEqual({ date: '2026-03-09', makeup: false });
  });

  it('warns and still returns the day when the write fails', () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    const failing: SqlExecutor = {
      ...opened.executor,
      transaction: () => {
        throw new Error('disk full');
      },
    };
    const result = creditReading({ db: failing, now: () => localAt(9).getTime(), coords: null });
    expect(result).toEqual({ date: '2026-03-10', makeup: false });
    expect(warn).toHaveBeenCalled();
  });
});
