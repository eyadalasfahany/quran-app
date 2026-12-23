import type { DatabaseSync } from 'node:sqlite';

import type { SqlExecutor } from '@/core/db/sql-executor';

import { openAzkarUserDb } from '../../../../jest/azkar-test-db';
import {
  activityRange,
  addActivity,
  countMetricsWithPrefix,
  dailyValues,
  datesWithMetric,
  insertEarnedBadges,
  listEarnedBadges,
  localDateKey,
  markActivity,
  markBadgesCelebrated,
  maxDailyMetric,
  readPagesList,
  recordItemOnce,
  recordPageRead,
  sumMetric,
  type RewardsStore,
} from './activity-repository';

type Opened = { database: DatabaseSync; executor: SqlExecutor };

const JAN_5_LATE = new Date(2026, 0, 5, 23, 59).getTime();
const JAN_6_EARLY = new Date(2026, 0, 6, 0, 1).getTime();
const JAN_6_NOON = new Date(2026, 0, 6, 12, 0).getTime();
const JAN_7_NOON = new Date(2026, 0, 7, 12, 0).getTime();

describe('rewards activity repository', () => {
  let opened: Opened;

  beforeEach(() => {
    opened = openAzkarUserDb();
  });

  afterEach(() => {
    opened.database.close();
  });

  /** A store whose clock reads `ms`. The repository writes through the same executor the test queries. */
  function storeAt(ms: number): RewardsStore {
    return { db: opened.executor, now: () => ms };
  }

  function rowsOf(table: string): unknown[] {
    return opened.database.prepare(`SELECT * FROM ${table}`).all();
  }

  describe('localDateKey', () => {
    it('zero-pads month and day and uses the device-local calendar day', () => {
      expect(localDateKey(JAN_5_LATE)).toBe('2026-01-05');
      expect(localDateKey(new Date(2026, 0, 6, 0, 0).getTime())).toBe('2026-01-06');
      expect(localDateKey(new Date(2026, 11, 31, 12, 0).getTime())).toBe('2026-12-31');
    });
  });

  describe('counting pages', () => {
    it('counts 100 pages read in any order as exactly 100', () => {
      // 211 and 604 share no factor, so this visits 100 different pages, far apart and out of order.
      const pages = Array.from({ length: 100 }, (_, index) => ((index * 211) % 604) + 1);
      expect(new Set(pages).size).toBe(100);
      pages.forEach((page, index) => {
        expect(recordPageRead(page, storeAt(JAN_6_NOON))).toBe(true);
        expect(sumMetric('quran_pages', storeAt(JAN_6_NOON))).toBe(index + 1);
      });
      expect(readPagesList(storeAt(JAN_6_NOON))).toEqual([...pages].sort((a, b) => a - b));
    });

    it('adds up over days, and counts a page read again on another day', () => {
      recordPageRead(300, storeAt(JAN_5_LATE));
      recordPageRead(5, storeAt(JAN_6_NOON));
      recordPageRead(5, storeAt(JAN_6_NOON));
      recordPageRead(300, storeAt(JAN_7_NOON));
      expect(sumMetric('quran_pages', storeAt(JAN_7_NOON))).toBe(3);
      expect(readPagesList(storeAt(JAN_7_NOON))).toEqual([5, 300]);
    });
  });

  describe('recordItemOnce', () => {
    it('counts an item once a day in every total, and again on another day', () => {
      const totals = ['hadith_read', 'hadith_collection:bukhari'];
      expect(recordItemOnce('hadith:bukhari:1', totals, storeAt(JAN_6_NOON))).toBe(true);
      expect(recordItemOnce('hadith:bukhari:1', totals, storeAt(JAN_6_NOON + 1))).toBe(false);
      expect(recordItemOnce('hadith:muslim:1', ['hadith_read', 'hadith_collection:muslim'], storeAt(JAN_6_NOON))).toBe(true);
      expect(recordItemOnce('hadith:bukhari:1', totals, storeAt(JAN_7_NOON))).toBe(true);
      expect(sumMetric('hadith_read', storeAt(JAN_7_NOON))).toBe(3);
      expect(sumMetric('hadith_collection:bukhari', storeAt(JAN_7_NOON))).toBe(2);
      expect(sumMetric('hadith_collection:muslim', storeAt(JAN_7_NOON))).toBe(1);
    });
  });

  describe('badges never overwrite each other', () => {
    it('keeps every earned badge and its first date when more are earned', () => {
      insertEarnedBadges(['pages.total.1', 'pages.total.2'], false, storeAt(JAN_6_NOON));
      const added = insertEarnedBadges(['pages.total.1', 'pages.total.5', 'surah.1'], false, storeAt(JAN_7_NOON));
      expect(added).toEqual(['pages.total.5', 'surah.1']);
      expect(listEarnedBadges(storeAt(JAN_7_NOON)).map((row) => [row.badgeId, row.earnedAt])).toEqual([
        ['pages.total.1', JAN_6_NOON],
        ['pages.total.2', JAN_6_NOON],
        ['pages.total.5', JAN_7_NOON],
        ['surah.1', JAN_7_NOON],
      ]);
    });
  });

  describe('addActivity', () => {
    it('accumulates on the same day and starts a new row on the next day', () => {
      addActivity('quran_ayahs', 3, storeAt(JAN_6_NOON));
      addActivity('quran_ayahs', 4, storeAt(JAN_6_EARLY));
      addActivity('quran_ayahs', 2, storeAt(JAN_7_NOON));

      expect(dailyValues('quran_ayahs', '2026-01-01', '2026-01-31', storeAt(JAN_7_NOON))).toEqual(
        new Map([
          ['2026-01-06', 7],
          ['2026-01-07', 2],
        ]),
      );
      expect(rowsOf('activity_days')).toHaveLength(2);
    });

    it('ignores zero, negative and non-integer amounts', () => {
      addActivity('quran_ayahs', 0, storeAt(JAN_6_NOON));
      addActivity('quran_ayahs', -1, storeAt(JAN_6_NOON));
      addActivity('quran_ayahs', 1.5, storeAt(JAN_6_NOON));
      addActivity('quran_ayahs', Number.NaN, storeAt(JAN_6_NOON));

      expect(rowsOf('activity_days')).toEqual([]);
    });
  });

  describe('markActivity', () => {
    it('stays at 1 after several calls on the same day', () => {
      markActivity('azkar_morning', storeAt(JAN_6_NOON));
      markActivity('azkar_morning', storeAt(JAN_6_NOON));
      markActivity('azkar_morning', storeAt(JAN_6_NOON));

      expect(dailyValues('azkar_morning', '2026-01-06', '2026-01-06', storeAt(JAN_6_NOON)).get('2026-01-06')).toBe(1);
    });
  });

  describe('recordPageRead', () => {
    it('counts the first read of a page and adds one to the day total', () => {
      expect(recordPageRead(10, storeAt(JAN_6_NOON))).toBe(true);

      expect(sumMetric('quran_pages', storeAt(JAN_6_NOON))).toBe(1);
      expect(opened.database.prepare('SELECT page, times_read, last_read_date FROM read_pages').all()).toEqual([
        { page: 10, times_read: 1, last_read_date: '2026-01-06' },
      ]);
    });

    it('returns false and changes nothing when the same page is read again the same day', () => {
      recordPageRead(10, storeAt(JAN_6_NOON));
      const before = JSON.stringify([rowsOf('read_pages'), rowsOf('activity_days')]);

      expect(recordPageRead(10, storeAt(JAN_6_NOON + 60_000))).toBe(false);

      expect(JSON.stringify([rowsOf('read_pages'), rowsOf('activity_days')])).toBe(before);
    });

    it('counts the same page again on the next day and keeps first_read_at', () => {
      recordPageRead(10, storeAt(JAN_6_NOON));
      expect(recordPageRead(10, storeAt(JAN_7_NOON))).toBe(true);

      expect(opened.database.prepare('SELECT first_read_at, times_read, last_read_date FROM read_pages').get()).toEqual(
        { first_read_at: JAN_6_NOON, times_read: 2, last_read_date: '2026-01-07' },
      );
      expect(sumMetric('quran_pages', storeAt(JAN_7_NOON))).toBe(2);
    });

    it('counts two different pages on the same day as two', () => {
      recordPageRead(1, storeAt(JAN_6_NOON));
      recordPageRead(2, storeAt(JAN_6_NOON));

      expect(maxDailyMetric('quran_pages', storeAt(JAN_6_NOON))).toBe(2);
      expect(readPagesList(storeAt(JAN_6_NOON))).toEqual([1, 2]);
    });

    it('accepts pages 1 and 604, and rejects 0, 605 and 1.5 without writing', () => {
      expect(recordPageRead(604, storeAt(JAN_6_NOON))).toBe(true);
      expect(recordPageRead(0, storeAt(JAN_6_NOON))).toBe(false);
      expect(recordPageRead(605, storeAt(JAN_6_NOON))).toBe(false);
      expect(recordPageRead(1.5, storeAt(JAN_6_NOON))).toBe(false);

      expect(readPagesList(storeAt(JAN_6_NOON))).toEqual([604]);
    });

    it('lands a read at 23:59 and one at 00:01 the next day on two dates', () => {
      recordPageRead(5, storeAt(JAN_5_LATE));
      recordPageRead(6, storeAt(JAN_6_EARLY));

      expect(datesWithMetric('quran_pages', storeAt(JAN_6_NOON))).toEqual(['2026-01-05', '2026-01-06']);
    });
  });

  describe('aggregates', () => {
    it('sumMetric adds every day and returns 0 for an unknown metric', () => {
      addActivity('sibha_taps', 10, storeAt(JAN_6_NOON));
      addActivity('sibha_taps', 5, storeAt(JAN_7_NOON));

      expect(sumMetric('sibha_taps', storeAt(JAN_7_NOON))).toBe(15);
      expect(sumMetric('never_written', storeAt(JAN_7_NOON))).toBe(0);
    });

    it('maxDailyMetric returns the best day and 0 when there are none', () => {
      addActivity('sibha_taps', 10, storeAt(JAN_6_NOON));
      addActivity('sibha_taps', 25, storeAt(JAN_7_NOON));

      expect(maxDailyMetric('sibha_taps', storeAt(JAN_7_NOON))).toBe(25);
      expect(maxDailyMetric('never_written', storeAt(JAN_7_NOON))).toBe(0);
    });

    it('countMetricsWithPrefix counts distinct names and matches LIKE wildcards literally', () => {
      addActivity('listen_reciter:1', 60, storeAt(JAN_6_NOON));
      addActivity('listen_reciter:1', 60, storeAt(JAN_7_NOON));
      addActivity('listen_reciter:2', 30, storeAt(JAN_7_NOON));
      addActivity('listen_other:9', 30, storeAt(JAN_7_NOON));

      expect(countMetricsWithPrefix('listen_reciter:', storeAt(JAN_7_NOON))).toBe(2);

      // `_` in the prefix is a literal underscore, so «listenXreciter» must not match «listen_reciter».
      addActivity('listenXreciter:3', 30, storeAt(JAN_7_NOON));
      expect(countMetricsWithPrefix('listen_reciter', storeAt(JAN_7_NOON))).toBe(2);
      expect(countMetricsWithPrefix('listenXreciter', storeAt(JAN_7_NOON))).toBe(1);
      expect(countMetricsWithPrefix('%', storeAt(JAN_7_NOON))).toBe(0);
    });

    it('dailyValues includes both ends of the range and nothing outside it', () => {
      addActivity('quran_pages', 1, storeAt(new Date(2026, 0, 4, 9).getTime()));
      addActivity('quran_pages', 2, storeAt(new Date(2026, 0, 5, 9).getTime()));
      addActivity('quran_pages', 3, storeAt(new Date(2026, 0, 6, 9).getTime()));
      addActivity('quran_pages', 4, storeAt(new Date(2026, 0, 7, 9).getTime()));

      expect(dailyValues('quran_pages', '2026-01-05', '2026-01-06', storeAt(JAN_7_NOON))).toEqual(
        new Map([
          ['2026-01-05', 2],
          ['2026-01-06', 3],
        ]),
      );
    });

    it('datesWithMetric returns the days with a value, oldest first', () => {
      addActivity('quran_pages', 1, storeAt(new Date(2026, 0, 9, 9).getTime()));
      addActivity('quran_pages', 1, storeAt(new Date(2026, 0, 2, 9).getTime()));
      addActivity('quran_pages', 1, storeAt(new Date(2026, 0, 5, 9).getTime()));

      expect(datesWithMetric('quran_pages', storeAt(JAN_7_NOON))).toEqual(['2026-01-02', '2026-01-05', '2026-01-09']);
    });
  });

  describe('badges', () => {
    it('insertEarnedBadges returns only the ids that were newly inserted and is idempotent', () => {
      expect(insertEarnedBadges(['badge-a', 'badge-b'], false, storeAt(JAN_6_NOON))).toEqual(['badge-a', 'badge-b']);
      expect(insertEarnedBadges(['badge-b', 'badge-c'], true, storeAt(JAN_7_NOON))).toEqual(['badge-c']);
      expect(insertEarnedBadges(['badge-a'], false, storeAt(JAN_7_NOON))).toEqual([]);

      expect(listEarnedBadges(storeAt(JAN_7_NOON))).toHaveLength(3);
    });

    it('keeps the first earned time and the celebrated flag of an existing badge', () => {
      insertEarnedBadges(['badge-a'], false, storeAt(JAN_6_NOON));
      insertEarnedBadges(['badge-a'], true, storeAt(JAN_7_NOON));

      expect(listEarnedBadges(storeAt(JAN_7_NOON))).toEqual([
        { badgeId: 'badge-a', earnedAt: JAN_6_NOON, celebrated: false },
      ]);
    });

    it('stores the celebrated flag as given on insert', () => {
      insertEarnedBadges(['badge-silent'], true, storeAt(JAN_6_NOON));
      insertEarnedBadges(['badge-new'], false, storeAt(JAN_6_NOON));

      expect(listEarnedBadges(storeAt(JAN_6_NOON))).toEqual([
        { badgeId: 'badge-new', earnedAt: JAN_6_NOON, celebrated: false },
        { badgeId: 'badge-silent', earnedAt: JAN_6_NOON, celebrated: true },
      ]);
    });

    it('markBadgesCelebrated flips only the given badges', () => {
      insertEarnedBadges(['badge-a', 'badge-b'], false, storeAt(JAN_6_NOON));

      markBadgesCelebrated(['badge-a'], storeAt(JAN_7_NOON));

      expect(listEarnedBadges(storeAt(JAN_7_NOON))).toEqual([
        { badgeId: 'badge-a', earnedAt: JAN_6_NOON, celebrated: true },
        { badgeId: 'badge-b', earnedAt: JAN_6_NOON, celebrated: false },
      ]);
    });
  });

  describe('activityRange', () => {
    it('returns every total in the range, and every row of the always-metric whatever its date', () => {
      addActivity('quran_pages', 2, storeAt(JAN_6_NOON));
      addActivity('quran_pages', 5, storeAt(JAN_7_NOON));
      addActivity('quran_read_seconds', 30, storeAt(new Date(2025, 11, 1, 12).getTime()));
      addActivity('sibha_taps', 9, storeAt(new Date(2026, 1, 1, 12).getTime()));

      const rows = activityRange('2026-01-06', '2026-01-31', 'quran_read_seconds', storeAt(JAN_7_NOON));
      expect(rows).toEqual([
        { date: '2025-12-01', metric: 'quran_read_seconds', value: 30 },
        { date: '2026-01-06', metric: 'quran_pages', value: 2 },
        { date: '2026-01-07', metric: 'quran_pages', value: 5 },
      ]);
    });

    it('returns nothing for an empty range with no always-metric rows', () => {
      expect(activityRange('2026-01-01', '2026-01-02', 'quran_read_seconds', storeAt(JAN_7_NOON))).toEqual([]);
    });
  });
});
