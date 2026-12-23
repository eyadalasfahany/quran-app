import type { SqlExecutor } from '@/core/db/sql-executor';
import { toHijri, type HijriDate } from '@/features/hijri/data/hijri-date';

import { addActivity, insertEarnedBadges, localDateKey, recordPageRead } from './activity-repository';
import { catalogFor } from './catalog';
import { badgeProgress, evaluateBadges } from './evaluate';
import { METRIC_PREFIXES, METRICS, metricId } from './metrics';
import { buildSnapshot, hijriMonthLength, MUSHAF_PAGE_COUNT, type BuildSnapshotInput } from './snapshot';
import { fixtureContentFacts, openRewardsContentDb, openRewardsUserDb } from './__fixtures__/rewards-fixtures';
import { fixtureQuestions, loadQuizFixture } from '@/features/quiz/data/__fixtures__/quiz-pack';

const DAY_MS = 86_400_000;
const fixtureCatalog = catalogFor(fixtureContentFacts());
const hijriOf = (date: Date): HijriDate | null => toHijri(date, 0);

type Db = ReturnType<typeof openRewardsUserDb>;

/** The first Gregorian day of a Hijri month of the wanted length, found by scanning the app's own calendar. */
function findMonthStart(month: number, length: number): { year: number; start: Date } {
  for (let year = 2024; year <= 2032; year += 1) {
    for (let offset = 0; offset < 366; offset += 1) {
      const date = new Date(year, 0, 1 + offset, 12, 0, 0, 0);
      const hijri = hijriOf(date);
      if (hijri !== null && hijri.month === month && hijri.day === 1 && hijriMonthLength(hijriOf, date, hijri) === length) {
        return { year: hijri.year, start: date };
      }
    }
  }
  throw new Error(`No Hijri month ${month} of ${length} days in the scanned years`);
}

/** The local day keys of a Hijri month, from its first day for `length` days. */
function monthDayKeys(start: Date, length: number): string[] {
  return Array.from({ length }, (_, index) => localDateKey(new Date(start.getFullYear(), start.getMonth(), start.getDate() + index, 12).getTime()));
}

function markReadingDays(executor: SqlExecutor, keys: readonly string[]): void {
  for (const key of keys) {
    executor.run(
      `INSERT INTO activity_days (date, metric, value, updated_at) VALUES (?, ?, 1, 0)
       ON CONFLICT(date, metric) DO UPDATE SET value = max(value, 1)`,
      [key, METRICS.readingDay],
    );
  }
}

function input(db: Db, contentDb: ReturnType<typeof openRewardsContentDb>, now: number): BuildSnapshotInput {
  return {
    db: db.executor,
    contentDb: contentDb.executor,
    streaks: { readingLongest: 0, azkarLongest: 0 },
    prayerNotificationsOn: false,
    hijriOf,
    now,
  };
}

describe('buildSnapshot', () => {
  let db: Db;
  let contentDb: ReturnType<typeof openRewardsContentDb>;

  beforeEach(() => {
    db = openRewardsUserDb();
    contentDb = openRewardsContentDb();
  });

  afterEach(() => {
    db.database.close();
    contentDb.database.close();
  });

  it('reads the quiz totals from user.db and the quiz categories from the pack (ADR 0140)', () => {
    loadQuizFixture(contentDb.executor, fixtureQuestions(1, 4, 1));
    db.executor.run(
      `INSERT INTO quiz_answers (id, question_key, category, climb_id, chosen, correct, answered_at, date) VALUES ('a1', 'fixture/1/1', 'fixture-category-1', 'climb-1', 0, 1, 100, '2026-01-05')`,
    );
    db.executor.run(
      `INSERT INTO quiz_answers (id, question_key, category, climb_id, chosen, correct, answered_at, date) VALUES ('a2', 'fixture/1/2', 'fixture-category-2', 'climb-1', 1, 0, 200, '2026-01-05')`,
    );

    const snapshot = buildSnapshot(input(db, contentDb, 0));
    expect(snapshot.quiz).toMatchObject({ bestRun: 1, answered: 2, right: 1, wrong: 1, rightTotal: 1 });
    expect(snapshot.content.quizCategories).toEqual([
      { slug: 'fixture-alpha', name: 'فئة تجريبية ١', total: 2 },
      { slug: 'fixture-beta', name: 'فئة تجريبية ٢', total: 2 },
    ]);
  });

  it('reads the page ranges, juz, hizb, dhikr units and Seerah eras from the content', () => {
    const snapshot = buildSnapshot(input(db, contentDb, 0));
    expect(snapshot.content.chapters).toHaveLength(114);
    expect(snapshot.content.juz).toHaveLength(30);
    expect(snapshot.content.hizb).toHaveLength(60);
    expect(snapshot.content.dhikrs).toEqual([{ unitKeys: ['ITEM-COUNTED'], text: 'نص تجريبي ١ — ليس ذكرًا' }]);
    // Five places in the content: one has no event and one is «other», so neither can be visited.
    expect(snapshot.content.seerahPlaceCount).toBe(3);
  });

  it('leaves the item rows out of the metric totals, and keeps every other metric', () => {
    addActivity(METRICS.quranPages, 3, { db: db.executor, now: () => 0 });
    db.executor.run(
      `INSERT INTO activity_days (date, metric, value, updated_at) VALUES (?, ?, 1, 0), (?, ?, 1, 0)`,
      ['2026-01-01', `${METRIC_PREFIXES.item}hadith:bukhari:1`, '2026-01-02', `${METRIC_PREFIXES.item}hadith:bukhari:2`],
    );
    const snapshot = buildSnapshot(input(db, contentDb, 0));
    expect(snapshot.metrics.get(METRICS.quranPages)?.total).toBe(3);
    expect([...snapshot.metrics.keys()].some((metric) => metric.startsWith(METRIC_PREFIXES.item))).toBe(false);
  });

  it('counts a page once per day, in any order, and a khatma of every page on the last-read days', () => {
    const day = new Date(2026, 0, 6, 10, 0).getTime();
    for (let page = MUSHAF_PAGE_COUNT; page >= 1; page -= 1) {
      recordPageRead(page, { db: db.executor, now: () => day });
    }
    expect(recordPageRead(1, { db: db.executor, now: () => day })).toBe(false);
    const snapshot = buildSnapshot(input(db, contentDb, day));
    expect(snapshot.metrics.get(METRICS.quranPages)?.total).toBe(MUSHAF_PAGE_COUNT);
    expect(snapshot.readPages.size).toBe(MUSHAF_PAGE_COUNT);
    expect(snapshot.lastReadDays).toHaveLength(MUSHAF_PAGE_COUNT);
  });

  it('backfills from a database with Azkar history and a completed khatma', () => {
    const at = new Date(2026, 2, 1, 9, 0).getTime();
    addActivity(metricId(METRIC_PREFIXES.azkarSession, 'morning'), 7, { db: db.executor, now: () => at });
    addActivity(METRICS.quranPages, MUSHAF_PAGE_COUNT, { db: db.executor, now: () => at });
    db.executor.run(
      `INSERT INTO khatma_plans (id, name, type, duration_days, start_verse_id, end_verse_id, start_date, status, completed_at,
         client_updated_at, deleted_at, dirty)
       VALUES ('plan-1', NULL, 'tilawah', 30, 1, 6236, '2026-02-01', 'completed', ?, 0, NULL, 0)`,
      [new Date(2026, 2, 1, 9, 0).getTime()],
    );
    for (let page = 1; page <= MUSHAF_PAGE_COUNT; page += 1) {
      db.executor.run(
        `INSERT INTO read_pages (page, first_read_at, times_read, last_read_date) VALUES (?, ?, 1, '2026-03-01')`,
        [page, at],
      );
    }
    const snapshot = buildSnapshot(input(db, contentDb, at));
    const earned = evaluateBadges(snapshot, new Set());
    expect(earned).toEqual(expect.arrayContaining(['azkar.morning.1', 'azkar.morning.7', 'khatma.total.1', 'pages.total.604', 'surah.1']));
    // 1 February to 1 March 2026, both days included: 29 days.
    expect(snapshot.fullPlanDays).toEqual([29]);
  });

  it('does not earn again what is already earned: the second evaluation is empty', () => {
    addActivity(METRICS.quranPages, 1, { db: db.executor, now: () => 0 });
    const snapshot = buildSnapshot(input(db, contentDb, 0));
    const first = evaluateBadges(snapshot, new Set());
    expect(first).toContain('pages.total.1');
    insertEarnedBadges(first, false, { db: db.executor, now: () => 0 });
    const again = evaluateBadges(buildSnapshot(input(db, contentDb, 0)), new Set(first));
    expect(again).toEqual([]);
  });

  it('a 29-day Ramadan with every day read earns the whole-month and the last-ten badges', () => {
    const { start } = findMonthStart(9, 29);
    markReadingDays(db.executor, monthDayKeys(start, 29));
    const snapshot = buildSnapshot(input(db, contentDb, start.getTime()));
    const earned = new Set(evaluateBadges(snapshot, new Set()));
    expect(earned).toContain('occasions.ramadan.all');
    expect(earned).toContain('occasions.ramadan.lastTen');
    expect(earned).toContain('occasions.ramadan.days.5');
    expect(snapshot.hijriMonthLengths.get(`${hijriOf(start)?.year}-9`)).toBe(29);
  });

  it('a 30-day Ramadan with 29 days read does not earn the whole-month badge', () => {
    const { start } = findMonthStart(9, 30);
    markReadingDays(db.executor, monthDayKeys(start, 29));
    const snapshot = buildSnapshot(input(db, contentDb, start.getTime()));
    expect(badgeProgress(findDef('occasions.ramadan.all'), snapshot).earned).toBe(false);
    expect(badgeProgress(findDef('occasions.ramadan.all'), snapshot).value).toBe(29);
  });

  it('a 30-day Ramadan with every day read earns the whole-month badge', () => {
    const { start } = findMonthStart(9, 30);
    markReadingDays(db.executor, monthDayKeys(start, 30));
    const snapshot = buildSnapshot(input(db, contentDb, start.getTime()));
    expect(badgeProgress(findDef('occasions.ramadan.all'), snapshot).earned).toBe(true);
    expect(badgeProgress(findDef('occasions.ramadan.lastTen'), snapshot).earned).toBe(true);
  });

  it('Dhul Hijjah: the first nine days in a 29-day and a 30-day month', () => {
    for (const length of [29, 30]) {
      const db2 = openRewardsUserDb();
      const { start } = findMonthStart(12, length);
      markReadingDays(db2.executor, monthDayKeys(start, 9));
      const snapshot = buildSnapshot(input(db2, contentDb, start.getTime()));
      expect(badgeProgress(findDef('occasions.dhulHijjah.nine'), snapshot).earned).toBe(true);
      expect(badgeProgress(findDef('occasions.dhulHijjah.first'), snapshot).earned).toBe(true);
      expect(badgeProgress(findDef('occasions.arafah'), snapshot).earned).toBe(true);
      db2.database.close();
    }
  });

  it('the best 30-day window of first reads counts a window that starts later', () => {
    const base = new Date(2026, 0, 1, 10, 0).getTime();
    for (let page = 1; page <= MUSHAF_PAGE_COUNT; page += 1) {
      const at = base + (page % 20) * DAY_MS;
      db.executor.run(
        `INSERT INTO read_pages (page, first_read_at, times_read, last_read_date) VALUES (?, ?, 1, ?)`,
        [page, at, localDateKey(at)],
      );
    }
    const snapshot = buildSnapshot(input(db, contentDb, base));
    expect(badgeProgress(findDef('khatma.30days'), snapshot).earned).toBe(true);
    expect(badgeProgress(findDef('khatma.7days'), snapshot).earned).toBe(false);
  });
});

function findDef(id: string) {
  const def = fixtureCatalog.find((badge) => badge.id === id);
  if (def === undefined) {
    throw new Error(`No badge ${id}`);
  }
  return def;
}
