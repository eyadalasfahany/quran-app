import type { DatabaseSync } from 'node:sqlite';

import type { RewardsStore } from '../data/activity-repository';
import { openAzkarUserDb } from '../../../../jest/azkar-test-db';

import { deferActivity, reportOncePerDay } from './buffer';
import { reportDuaView, reportHadithView, reportSeerahEvent } from './view-reports';

jest.mock('./buffer', () => ({
  deferActivity: jest.fn(),
  reportOncePerDay: jest.fn(),
}));

/** Runs the task the last deferred call queued, against a real database, as the buffer's flush would. */
function runDeferred(store: RewardsStore): boolean {
  const task = jest.mocked(deferActivity).mock.calls.at(-1)?.[0];
  if (task === undefined) {
    throw new Error('no task was deferred');
  }
  return task(store);
}

describe('view reports', () => {
  let database: DatabaseSync;
  let store: RewardsStore;

  beforeEach(() => {
    jest.clearAllMocks();
    const opened = openAzkarUserDb();
    database = opened.database;
    store = { db: opened.executor, now: () => new Date(2026, 0, 6, 12, 0).getTime() };
  });

  afterEach(() => {
    database.close();
  });

  function totalOf(metric: string): number {
    const row = database.prepare('SELECT SUM(value) AS total FROM activity_days WHERE metric = ?').get(metric) as
      | { total: number | null }
      | undefined;
    return row?.total ?? 0;
  }

  it('queues a hadith read through the item row, keyed by the hadith, with its collection', () => {
    reportHadithView('bukhari', '1');
    expect(deferActivity).toHaveBeenCalledTimes(1);
    expect(runDeferred(store)).toBe(true);
    expect(totalOf('hadith_read')).toBe(1);
    expect(totalOf('hadith_collection:bukhari')).toBe(1);
  });

  it('counts a hadith once per day, even when it is read again', () => {
    reportHadithView('bukhari', '1');
    runDeferred(store);
    reportHadithView('bukhari', '1');
    runDeferred(store);
    expect(totalOf('hadith_read')).toBe(1);
  });

  it('counts a dua once per dua per day, and the same key from any screen counts once', () => {
    reportDuaView('quran:1');
    runDeferred(store);
    reportDuaView('quran:1');
    runDeferred(store);
    expect(totalOf('dua_read')).toBe(1);
  });

  it('marks a seerah event, its era and its places once a day, leaving out «أخرى»', () => {
    reportSeerahEvent({ id: 'e1', era: 'bh', placeId: 'makkah', alsoPlaceIds: ['makkah', 'other', 'taif'] });
    expect(reportOncePerDay).toHaveBeenCalledWith('seerah_event:e1');
    expect(reportOncePerDay).toHaveBeenCalledWith('seerah_level:bh');
    expect(reportOncePerDay).toHaveBeenCalledWith('seerah_place:makkah');
    expect(reportOncePerDay).toHaveBeenCalledWith('seerah_place:taif');
    expect(reportOncePerDay).not.toHaveBeenCalledWith('seerah_place:other');
    expect(reportOncePerDay).toHaveBeenCalledTimes(4);
  });

  it('marks no era when the event has none', () => {
    reportSeerahEvent({ id: 'e2', era: null, placeId: 'other', alsoPlaceIds: [] });
    expect(reportOncePerDay).toHaveBeenCalledTimes(1);
    expect(reportOncePerDay).toHaveBeenCalledWith('seerah_event:e2');
  });
});
