import { EMPTY_QUIZ_TOTALS, type QuizCategory } from '@/features/quiz/data/types';
import { openAzkarContentDb, openAzkarUserDb } from '../../../../../jest/azkar-test-db';
import type { ContentFacts } from '../catalog-types';
import { MUSHAF_PAGE_COUNT, type RewardsSnapshot, type StreakInput } from '../snapshot';

/** Synthetic content for the tests: 114 chapters over 604 pages, 30 juz, 60 hizb, one counted dhikr, three Seerah places. */
export const FIXTURE_CONTENT_SUMMARY = {
  chapters: 114,
  juz: 30,
  hizb: 60,
  dhikrs: 1,
  seerahPlaces: 3,
} as const;

/** The page span of chapter `index` (1-based). Contiguous and covering 1..604. */
export function chapterPages(index: number): { firstPage: number; lastPage: number } {
  return {
    firstPage: Math.floor(((index - 1) * MUSHAF_PAGE_COUNT) / 114) + 1,
    lastPage: Math.floor((index * MUSHAF_PAGE_COUNT) / 114),
  };
}

/** The juz and hizb of a page: 30 juz and 60 hizb, contiguous. */
function juzOf(page: number): number {
  return Math.min(30, Math.ceil((page * 30) / MUSHAF_PAGE_COUNT));
}

function hizbOf(page: number): number {
  return Math.min(60, Math.ceil((page * 60) / MUSHAF_PAGE_COUNT));
}

/** An in-memory content database with the Quran pages, chapters, one Azkar session dhikr and the Seerah tables. */
export function openRewardsContentDb(): ReturnType<typeof openAzkarContentDb> {
  const opened = openAzkarContentDb();
  const db = opened.executor;

  for (let index = 1; index <= 114; index += 1) {
    const { firstPage, lastPage } = chapterPages(index);
    db.run(
      `INSERT INTO chapters (id, name_arabic, name_simple, name_en, revelation_place, revelation_order, verses_count,
         bismillah_pre, bismillah_text, bismillah_imlaei, page_start, page_end)
       VALUES (?, ?, ?, ?, 'makkah', ?, 1, 0, NULL, NULL, ?, ?)`,
      [index, `سورة تجريبية ${index}`, `fixture-${index}`, `Fixture ${index}`, index, firstPage, lastPage],
    );
  }
  for (let page = 1; page <= MUSHAF_PAGE_COUNT; page += 1) {
    db.run(
      `INSERT INTO verses (id, verse_key, chapter_id, verse_number, juz, hizb, rub_el_hizb, page, sajdah, text_uthmani, text_search)
       VALUES (?, ?, 1, ?, ?, ?, 1, ?, 'none', 'FIXTURE text', 'fixture')`,
      [page, `1:${page}`, page, juzOf(page), hizbOf(page), page],
    );
  }

  db.run(
    `INSERT INTO azkar_categories (resource_id, id, kind, position, occasion, progress_period)
     VALUES (1, 'morning', 'session', 1, 'morning', 'daily')`,
  );
  db.run(
    `INSERT INTO azkar_entries (resource_id, id, entry_key, chapter_id, position, source_reference, entry_type, occasion,
       timing_type, timing_prayer, timing_policy_id, review_status, source_version, imported_at, home)
     VALUES (1, 1, 'fixture-entry', 1, 1, 'fixture', 'invocation', 'morning', NULL, NULL, NULL, 'sourced', 'fixture', 0, NULL)`,
  );
  db.run(
    `INSERT INTO azkar_entry_categories (resource_id, category_id, entry_id, variation_key, position)
     VALUES (1, 'morning', 1, 'default', 1)`,
  );
  db.run(
    `INSERT INTO azkar_items (resource_id, id, entry_id, item_key, variation_key, position, kind, required_count, speaker,
       source_dua_id, text_en, transliteration, source_text_sha256, repeat_group, repeat_times)
     VALUES (1, 1, 1, 'ITEM-COUNTED', 'default', 1, 'recitation', 3, NULL, NULL, NULL, NULL, NULL, NULL, NULL)`,
  );
  db.run(
    `INSERT INTO azkar_segments (resource_id, item_id, position, kind, text_ar, quran_surah, quran_verse_from, quran_verse_to,
       text_search, word_from, word_to)
     VALUES (1, 1, 1, 'text', 'نص تجريبي ١ — ليس ذكرًا', NULL, NULL, NULL, NULL, NULL, NULL)`,
  );

  // Places 1 to 3 have an event; place 4 has none, and place 5 is the «other» bucket.
  for (let id = 1; id <= 5; id += 1) {
    db.run(
      `INSERT INTO seerah_places (resource_id, id, slug, parent_id, kind, name_ar, lat, lng, geo_precision, flags)
       VALUES (1, ?, ?, NULL, 'city', ?, NULL, NULL, NULL, '[]')`,
      [id, id === 5 ? 'other' : `place-${id}`, `موضع تجريبي ${id}`],
    );
  }
  const events = [
    { id: 1, place: 1, also: '[2]', era: 'bh' },
    { id: 2, place: 3, also: '[]', era: 'ah' },
    { id: 3, place: 5, also: '[]', era: null },
  ];
  for (const event of events) {
    db.run(
      `INSERT INTO seerah_events (resource_id, id, slug, position, section_id, title_ar, kind, place_id, also, era, flags)
       VALUES (1, ?, ?, ?, 1, 'حدث تجريبي', 'event', ?, ?, ?, '[]')`,
      [event.id, `event-${event.id}`, event.id, event.place, event.also, event.era],
    );
  }
  return opened;
}

/** The content facts read from the fixture database, without a database: the same shape the snapshot builds. */
export function fixtureContentFacts(): ContentFacts {
  const chapters = Array.from({ length: 114 }, (_, index) => {
    const id = index + 1;
    return { id, nameArabic: `سورة تجريبية ${id}`, number: id, ...chapterPages(id) };
  });
  const spans = (count: number, of: (page: number) => number) =>
    Array.from({ length: count }, (_, index) => {
      const number = index + 1;
      const pages = Array.from({ length: MUSHAF_PAGE_COUNT }, (__, page) => page + 1).filter((page) => of(page) === number);
      return { number, firstPage: pages[0] ?? 1, lastPage: pages[pages.length - 1] ?? 1 };
    });
  return {
    chapters,
    juz: spans(30, juzOf),
    hizb: spans(60, hizbOf),
    dhikrs: [{ unitKeys: ['ITEM-COUNTED'], text: 'نص تجريبي ١ — ليس ذكرًا' }],
    seerahPlaceCount: 3,
    quizCategories: [],
  };
}

/** `count` quiz categories of 20 questions each (no pack in the fixture). */
export function fixtureQuizCategories(count: number): QuizCategory[] {
  return Array.from({ length: count }, (_, index) => ({ slug: `fixture-category-${index + 1}`, name: `فئة تجريبية ${index + 1}`, total: 20 }));
}

/** An empty snapshot with the fixture content, for rule tests. Override what a test needs. */
export function emptySnapshot(overrides: Partial<RewardsSnapshot> = {}): RewardsSnapshot {
  return {
    now: 0,
    metrics: new Map(),
    readPages: new Map(),
    presence: {
      myDua: 0,
    },
    fullPlanDays: [],
    streaks: { readingLongest: 0, azkarLongest: 0 } satisfies StreakInput,
    prayerNotificationsOn: false,
    hijriReadDays: new Map(),
    hijriMonthLengths: new Map(),
    ramadanLastReadPages: new Map(),
    firstReadDays: [],
    lastReadDays: [],
    quiz: EMPTY_QUIZ_TOTALS,
    content: fixtureContentFacts(),
    ...overrides,
  };
}

/** A fresh user database for the snapshot tests. */
export function openRewardsUserDb(): ReturnType<typeof openAzkarUserDb> {
  return openAzkarUserDb();
}
