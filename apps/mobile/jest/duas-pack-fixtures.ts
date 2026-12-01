import type { SqlExecutor } from '@/core/db/sql-executor';
import { normalizeForSearch } from '@/core/text/normalizeForSearch';

import { seedHisnFixture } from './hisn-dua-fixtures';

/**
 * Placeholder duas for the Duas data tests (ADR 0091). Every text says it is not a dua; nothing here is religious text.
 * The duas pack is resource 50; the Hisn fixture (azkar) is resource 7.
 */
export const DUAS_FIXTURE_RESOURCE_ID = 50;
export const HADITH_TEXT_1 = 'نص تجريبي ١ — إلى ليس دعاءً';
export const HADITH_TEXT_2 = 'نص تجريبي ٢ — بلا مجموعة';

/** Indexes every Azkar text segment the way the importer does: the normalised form in `text_search`. */
export function indexAzkarText(executor: SqlExecutor): void {
  const rows = executor.all<{ itemId: number; position: number; textAr: string }>(
    `SELECT item_id AS itemId, position, text_ar AS textAr FROM azkar_segments WHERE kind = 'text'`,
  );
  for (const row of rows) {
    executor.run(`UPDATE azkar_segments SET text_search = ? WHERE item_id = ? AND position = ?`, [
      normalizeForSearch(row.textAr),
      row.itemId,
      row.position,
    ]);
  }
}

/** One surah (number 1, named with placeholders) for the Quranic dua's name and reference. */
export function seedSurahFixture(executor: SqlExecutor): void {
  executor.run(
    `INSERT INTO chapters (id, name_arabic, name_simple, name_en, revelation_place, revelation_order, verses_count, bismillah_pre, page_start, page_end)
     VALUES (1, 'FIXTURE سورة ١', 'FIXTURE surah one', 'FIXTURE surah one', 'makkah', 1, 7, 0, 1, 1)`,
  );
}

/**
 * The duas pack: one Quranic dua (`quran:1:1`), a HadeethEnc group with two duas (`hadeethenc:1` in the group,
 * `hadeethenc:2` outside any group). Hadith text is indexed in `text_search`, as the importer does.
 */
export function seedDuasPackFixture(executor: SqlExecutor): void {
  const resourceId = DUAS_FIXTURE_RESOURCE_ID;
  executor.run(
    `INSERT INTO installed_resources (resource_id, "group", version, sha256, last_checked_at) VALUES (?, 'duas', 1, 'fixture', 0)`,
    [resourceId],
  );
  executor.run(`INSERT INTO dua_groups (resource_id, id, source_category_id, title, position) VALUES (?, 1, 1, 'FIXTURE group 1', 1)`, [
    resourceId,
  ]);
  executor.run(
    `INSERT INTO dua_items (resource_id, id, dua_key, kind, group_id, position) VALUES
       (?, 1, 'quran:1:1', 'quran', NULL, 1),
       (?, 10, 'hadeethenc:1', 'hadith', 1, 2),
       (?, 11, 'hadeethenc:2', 'hadith', NULL, 3)`,
    [resourceId, resourceId, resourceId],
  );
  executor.run(`INSERT INTO dua_quran_spans (resource_id, item_id, surah, verse_from, verse_to) VALUES (?, 1, 1, 1, NULL)`, [resourceId]);
  executor.run(
    `INSERT INTO dua_hadith (resource_id, item_id, hadeeth_id, title, hadeeth, attribution, grade, explanation, reference, hints, text_search, source_url)
     VALUES (?, 10, 1, 'FIXTURE title 1', ?, 'FIXTURE attr', NULL, NULL, NULL, NULL, ?, 'https://example.test/1'),
            (?, 11, 2, 'FIXTURE title 2', ?, 'FIXTURE attr', NULL, NULL, NULL, NULL, ?, 'https://example.test/2')`,
    [
      resourceId,
      HADITH_TEXT_1,
      normalizeForSearch(HADITH_TEXT_1),
      resourceId,
      HADITH_TEXT_2,
      normalizeForSearch(HADITH_TEXT_2),
    ],
  );
}

/**
 * Duas v2 (ADR 0105): one sourced Masnun dua (`masnun:fixture-1`) in its own group (id 9), with its `dua_sourced_texts`
 * row and the `dua_hadith` row that shares its item id. The group has origin `masnun` and no `kind = 'hadith'` item, so
 * the existing lists must not change. Every text is a placeholder.
 */
export function seedSourcedDuaFixture(executor: SqlExecutor): void {
  const resourceId = DUAS_FIXTURE_RESOURCE_ID;
  const arabic = 'نص تجريبي ٣ — ليس دعاءً';
  executor.run(
    `INSERT INTO dua_groups (resource_id, id, source_category_id, title, position, origin, parent_id)
     VALUES (?, 9, 38, 'FIXTURE masnun group', 9, 'masnun', NULL)`,
    [resourceId],
  );
  executor.run(
    `INSERT INTO dua_items (resource_id, id, dua_key, kind, group_id, position) VALUES (?, 90, 'masnun:fixture-1', 'sourced', 9, 90)`,
    [resourceId],
  );
  executor.run(
    `INSERT INTO dua_sourced_texts (resource_id, item_id, origin, text_ar, text_search) VALUES (?, 90, 'masnun', ?, ?)`,
    [resourceId, arabic, normalizeForSearch(arabic)],
  );
  executor.run(
    `INSERT INTO dua_hadith (resource_id, item_id, hadeeth_id, title, hadeeth, attribution, grade, explanation, reference, hints, text_search, source_url)
     VALUES (?, 90, 90, 'FIXTURE sourced title', ?, 'FIXTURE attr', NULL, NULL, NULL, NULL, ?, 'https://example.test/90')`,
    [resourceId, arabic, normalizeForSearch(arabic)],
  );
}

/** Everything the Duas data tests read: the surah, the Hisn azkar pack (indexed), and the duas pack. */
export function seedDuasFixtures(executor: SqlExecutor): void {
  seedSurahFixture(executor);
  seedHisnFixture(executor);
  indexAzkarText(executor);
  seedDuasPackFixture(executor);
}

export const BUKHARI_FIXTURE_RESOURCE_ID = 60;
export const MUSLIM_FIXTURE_RESOURCE_ID = 61;

/**
 * Installs two hadith collection packs (Bukhari and Muslim, each with its own resource id) and the duas pack's
 * `dua_collection_books` rows (ADR 0091 part 4). Bukhari book 80 holds two hadith; book 81 is empty. Muslim book 48 has
 * no title, so it takes the fallback name. Muslim book 49 is empty. Every text is a placeholder. Needs the duas pack
 * (resource 50) installed first.
 */
export function seedHadithBookFixtures(executor: SqlExecutor): void {
  const bukhari = BUKHARI_FIXTURE_RESOURCE_ID;
  const muslim = MUSLIM_FIXTURE_RESOURCE_ID;
  executor.run(
    `INSERT INTO installed_resources (resource_id, "group", version, sha256, last_checked_at)
     VALUES (?, 'hadith_collections', 1, 'fixture', 0), (?, 'hadith_collections', 1, 'fixture', 0)`,
    [bukhari, muslim],
  );
  executor.run(
    `INSERT INTO hadith_collections (resource_id, id, slug, source_code, title_ar, title_en, attribution_ar, attribution_en, total_hadith, books_count)
     VALUES (?, 1, 'bukhari', 'fixture', 'FIXTURE collection', NULL, 'FIXTURE attr', 'FIXTURE attr', 2, 2),
            (?, 2, 'muslim', 'fixture', 'FIXTURE collection', NULL, 'FIXTURE attr', 'FIXTURE attr', 2, 2)`,
    [bukhari, muslim],
  );
  executor.run(
    `INSERT INTO hadith_books (resource_id, id, book_number, title_ar, title_en, position, hadith_count)
     VALUES (?, 1, '80', 'FIXTURE book title 80', NULL, 1, 2),
            (?, 2, '81', 'FIXTURE book title 81', NULL, 2, 0),
            (?, 3, '48', NULL, NULL, 1, 1),
            (?, 4, '49', 'FIXTURE book title 49', NULL, 2, 0)`,
    [bukhari, bukhari, muslim, muslim],
  );
  executor.run(
    `INSERT INTO hadith_entries (resource_id, id, book_id, chapter_id, hadith_number, position, text_ar, text_search)
     VALUES (?, 1, 1, NULL, '80.1', 1, 'FIXTURE hadith text 80.1 with  double  spaces ', 'fixture'),
            (?, 2, 1, NULL, '80.2', 2, 'FIXTURE hadith text 80.2', 'fixture'),
            (?, 3, 3, NULL, '48.1', 1, 'FIXTURE hadith text 48.1', 'fixture')`,
    [bukhari, bukhari, muslim],
  );
  executor.run(
    `INSERT INTO dua_collection_books (resource_id, id, collection_slug, book_number, position)
     VALUES (?, 1, 'bukhari', '80', 1),
            (?, 2, 'muslim', '48', 2),
            (?, 3, 'nasai', '50', 3),
            (?, 4, 'muslim', '49', 4),
            (?, 5, 'muslim', '99', 5)`,
    [DUAS_FIXTURE_RESOURCE_ID, DUAS_FIXTURE_RESOURCE_ID, DUAS_FIXTURE_RESOURCE_ID, DUAS_FIXTURE_RESOURCE_ID, DUAS_FIXTURE_RESOURCE_ID],
  );
}

/**
 * Two placeholder verses (1:1 and 1:2) for the Quranic dua fixtures, so a card's verse text can be read. The text is a
 * marked placeholder, never Quran.
 */
export function seedQuranVerseFixtures(executor: SqlExecutor): void {
  for (const verseNumber of [1, 2]) {
    executor.run(
      `INSERT INTO verses (id, verse_key, chapter_id, verse_number, juz, hizb, rub_el_hizb, page, sajdah, text_uthmani, text_search)
       VALUES (?, ?, 1, ?, 1, 1, 1, 1, 'none', ?, 'fixture')`,
      [verseNumber, `1:${verseNumber}`, verseNumber, `FIXTURE verse 1:${verseNumber} — not Quran`],
    );
  }
}

/**
 * Duas v2 groups and items (ADR 0105), in the duas pack (resource 50), for the sourced tests. Every text is a placeholder.
 * Groups: Masnun category 20 with sub-categories 21 and 22 (22 is empty); Hisn chapter 30 and an empty chapter 31.
 * Group 9 (from `seedSourcedDuaFixture`) is a top-level Masnun group with no sub-category, so its dua has none.
 * Items: 91 Masnun with a Quran quote (words 2 to 3 of verse 1:1); 92 Masnun without segments; 93 Hisn chapter;
 * 94 HadeethEnc excerpt in group 1 (origin NULL) with its own `dua_hadith` row. Seed only after `seedDuasPackFixture`.
 * Item 1 (`quran:1:1`) is not changed here: a test that needs its word range updates its span.
 */
export function seedDuasV2Fixture(executor: SqlExecutor): void {
  const resourceId = DUAS_FIXTURE_RESOURCE_ID;
  executor.run(
    `INSERT INTO dua_groups (resource_id, id, source_category_id, title, position, origin, parent_id) VALUES
       (?, 20, 40, 'FIXTURE masnun category', 20, 'masnun', NULL),
       (?, 21, 41, 'FIXTURE sub 1', 21, 'masnun', 20),
       (?, 22, 42, 'FIXTURE sub 2 (empty)', 22, 'masnun', 20),
       (?, 30, 50, 'FIXTURE chapter 1', 30, 'sunnah_hisn', NULL),
       (?, 31, 51, 'FIXTURE chapter 2 (empty)', 31, 'sunnah_hisn', NULL)`,
    [resourceId, resourceId, resourceId, resourceId, resourceId],
  );
  executor.run(
    `INSERT INTO dua_items (resource_id, id, dua_key, kind, group_id, position) VALUES
       (?, 91, 'masnun:fixture-2', 'sourced', 21, 91),
       (?, 92, 'masnun:fixture-3', 'sourced', 22, 92),
       (?, 93, 'sunnahhisn:fixture-1', 'sourced', 30, 93),
       (?, 94, 'hadeethenc:excerpt-1', 'sourced', 1, 94)`,
    [resourceId, resourceId, resourceId, resourceId],
  );
  for (const [itemId, origin, text] of [
    [91, 'masnun', 'FIXTURE text block 1'],
    [92, 'masnun', 'FIXTURE text 92'],
    [93, 'sunnah_hisn', 'FIXTURE text 93'],
    [94, 'hadeethenc', 'FIXTURE text 94'],
  ] as const) {
    executor.run(
      `INSERT INTO dua_sourced_texts (resource_id, item_id, origin, text_ar, instruction_ar, text_en, reference, text_search)
       VALUES (?, ?, ?, ?, NULL, NULL, 'FIXTURE reference', ?)`,
      [resourceId, itemId, origin, text, normalizeForSearch(text)],
    );
  }
  executor.run(
    `INSERT INTO dua_sourced_segments (resource_id, item_id, position, kind, text_ar, quran_surah, quran_verse_from, quran_verse_to, word_from, word_to)
     VALUES (?, 91, 1, 'text', 'FIXTURE text block 1', NULL, NULL, NULL, NULL, NULL),
            (?, 91, 2, 'quran', NULL, 1, 1, NULL, 2, 3)`,
    [resourceId, resourceId],
  );
  executor.run(
    `INSERT INTO dua_hadith (resource_id, item_id, hadeeth_id, title, hadeeth, attribution, grade, explanation, reference, hints, text_search, source_url)
     VALUES (?, 94, 94, 'FIXTURE excerpt title', 'FIXTURE hadith 94', 'FIXTURE attr', NULL, NULL, NULL, NULL, ?, 'https://example.test/94')`,
    [resourceId, normalizeForSearch('FIXTURE hadith 94')],
  );
}

/**
 * Word rows for verse 1 (`seedQuranVerseFixtures` must run first): placeholder words `كلمة١` to `كلمة٤` at positions 1 to 4
 * and the end row at 5. The Quran words are placeholders, so a test can show a word slice exactly.
 */
export function seedQuranWordFixtures(executor: SqlExecutor): void {
  const words = ['كلمة١', 'كلمة٢', 'كلمة٣', 'كلمة٤'];
  words.forEach((word, index) => {
    executor.run(
      `INSERT INTO words (verse_id, position, char_type, text_uthmani, text_imlaei) VALUES (1, ?, 'word', ?, ?)`,
      [index + 1, word, word],
    );
  });
  executor.run(`INSERT INTO words (verse_id, position, char_type, text_uthmani, text_imlaei) VALUES (1, 5, 'end', '', '')`);
}

/**
 * Quran spans that a Masnun sub-category (group 21) and a Hisn chapter (group 30) hold (ADR 0105 addendum): items 95 and
 * 96, `kind = 'quran'` with a group, keyed `masnun:fixture-span` and `sunnah-hisn:fixture-span`. The span covers verses
 * 1 to 2 of surah 1. Seed after `seedDuasV2Fixture` (it creates groups 21 and 30) and `seedQuranVerseFixtures`.
 */
export function seedGroupQuranSpanFixture(executor: SqlExecutor): void {
  const resourceId = DUAS_FIXTURE_RESOURCE_ID;
  executor.run(
    `INSERT INTO dua_items (resource_id, id, dua_key, kind, group_id, position) VALUES
       (?, 95, 'masnun:fixture-span', 'quran', 21, 95),
       (?, 96, 'sunnah-hisn:fixture-span', 'quran', 30, 96)`,
    [resourceId, resourceId],
  );
  executor.run(
    `INSERT INTO dua_quran_spans (resource_id, item_id, surah, verse_from, verse_to) VALUES (?, 95, 1, 1, 2), (?, 96, 1, 1, 2)`,
    [resourceId, resourceId],
  );
}
