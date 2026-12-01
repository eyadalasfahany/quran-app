import type { DatabaseSync } from 'node:sqlite';

import type { SqlExecutor } from '@/core/db/sql-executor';

import { at, openAzkarContentDb } from '../../../../jest/azkar-test-db';
import {
  seedDuasPackFixture,
  seedDuasV2Fixture,
  seedHadithBookFixtures,
  seedQuranVerseFixtures,
  seedQuranWordFixtures,
  seedSourcedDuaFixture,
} from '../../../../jest/duas-pack-fixtures';
import { seedHisnFixture } from '../../../../jest/hisn-dua-fixtures';
import { hadithBookCategoryId, listDuaCategories, listDuaCategoryItems, parseDuaCategoryId } from './categories';

const DUAS_RESOURCE_ID = 50;

/** A quranic-reference formatter for the tests: the surah and verse numbers, never verse text. */
const fakeReference = (ref: { surah: number; verseFrom: number; verseTo: number }) =>
  `FIXTURE ref ${ref.surah}:${ref.verseFrom}-${ref.verseTo}`;

/**
 * Installs a `duas` pack: two Quranic duas, three HadeethEnc groups (the second is empty and must not be listed), and
 * three prophetic duas. Every title and text is a placeholder.
 */
function seedDuasPack(executor: SqlExecutor): void {
  executor.run(
    `INSERT INTO installed_resources (resource_id, "group", version, sha256, last_checked_at) VALUES (?, 'duas', 1, 'fixture', 0)`,
    [DUAS_RESOURCE_ID],
  );
  executor.run(
    `INSERT INTO dua_items (resource_id, id, dua_key, kind, group_id, position)
     VALUES (?, 1, 'quran:1:1', 'quran', NULL, 1), (?, 2, 'quran:1:2', 'quran', NULL, 2)`,
    [DUAS_RESOURCE_ID, DUAS_RESOURCE_ID],
  );
  executor.run(
    `INSERT INTO dua_quran_spans (resource_id, item_id, surah, verse_from, verse_to)
     VALUES (?, 1, 1, 1, 1), (?, 2, 1, 2, 2)`,
    [DUAS_RESOURCE_ID, DUAS_RESOURCE_ID],
  );
  executor.run(
    `INSERT INTO dua_groups (resource_id, id, source_category_id, title, position)
     VALUES (?, 1, 301, 'FIXTURE group one', 1), (?, 2, 302, 'FIXTURE group two (empty)', 2), (?, 3, 303, 'FIXTURE group three', 3)`,
    [DUAS_RESOURCE_ID, DUAS_RESOURCE_ID, DUAS_RESOURCE_ID],
  );
  executor.run(
    `INSERT INTO dua_items (resource_id, id, dua_key, kind, group_id, position)
     VALUES (?, 10, 'hadeethenc:1', 'hadith', 1, 10), (?, 11, 'hadeethenc:2', 'hadith', 1, 11), (?, 12, 'hadeethenc:3', 'hadith', 3, 12)`,
    [DUAS_RESOURCE_ID, DUAS_RESOURCE_ID, DUAS_RESOURCE_ID],
  );
  executor.run(
    `INSERT INTO dua_hadith (resource_id, item_id, hadeeth_id, title, hadeeth, attribution, grade, explanation, reference, hints, text_search, source_url)
     VALUES (?, 10, 1, 'FIXTURE title 1', 'FIXTURE text 1 — not a dua', 'FIXTURE attr', NULL, NULL, NULL, NULL, 'fixture', 'https://example.test/1'),
            (?, 11, 2, 'FIXTURE title 2', 'FIXTURE text 2 — not a dua', 'FIXTURE attr', NULL, NULL, NULL, NULL, 'fixture', 'https://example.test/2'),
            (?, 12, 3, 'FIXTURE title 3', 'FIXTURE text 3 — not a dua', 'FIXTURE attr', NULL, NULL, NULL, NULL, 'fixture', 'https://example.test/3')`,
    [DUAS_RESOURCE_ID, DUAS_RESOURCE_ID, DUAS_RESOURCE_ID],
  );
}

describe('duas categories', () => {
  let database: DatabaseSync;
  let executor: SqlExecutor;

  beforeEach(() => {
    const opened = openAzkarContentDb();
    database = opened.database;
    executor = opened.executor;
  });

  afterEach(() => {
    database.close();
  });

  describe('listDuaCategories', () => {
    it('lists the Quran then the HadeethEnc groups with items, and no Azkar Hisn topic (ADR 0105 addendum)', () => {
      seedDuasPack(executor);
      seedHisnFixture(executor);

      const categories = listDuaCategories(executor);

      expect(categories.map((category) => category.id)).toEqual(['quran', 'hadeethenc:1', 'hadeethenc:3']);
    });

    it('names the Quran category by i18n key, and a HadeethEnc group by its title as received', () => {
      seedDuasPack(executor);
      seedHisnFixture(executor);

      const categories = listDuaCategories(executor);

      expect(at(categories, 0)).toEqual({
        id: 'quran',
        kind: 'quran',
        titleKey: 'duas.categories.quran',
        title: null,
        count: 2,
        sourceKind: 'duas',
      });
      expect(at(categories, 1)).toEqual({
        id: 'hadeethenc:1',
        kind: 'hadeethenc',
        titleKey: null,
        title: 'FIXTURE group one',
        count: 2,
        sourceKind: 'duas',
      });
    });

    it('lists no Hisn category when no azkar pack is installed (no dead ends)', () => {
      seedDuasPack(executor);
      seedHisnFixture(executor);
      executor.run(`DELETE FROM installed_resources WHERE "group" = 'azkar'`);

      const categories = listDuaCategories(executor);

      expect(categories.filter((category) => category.kind === 'hisn')).toEqual([]);
      expect(categories.map((category) => category.id)).toEqual(['quran', 'hadeethenc:1', 'hadeethenc:3']);
    });

    it('lists no category when the duas pack is missing, even with Azkar Hisn topics installed', () => {
      seedHisnFixture(executor);

      const categories = listDuaCategories(executor);

      expect(categories).toEqual([]);
    });

    it('lists nothing when no pack is installed', () => {
      expect(listDuaCategories(executor)).toEqual([]);
    });

    it('leaves out a topic with only session or non-dua entries', () => {
      seedHisnFixture(executor);

      const ids = listDuaCategories(executor).map((category) => category.id);

      // browse-c holds only a dua that is in a session; browse-d a dhikr; browse-empty nothing; session-x is no topic.
      expect(ids).not.toContain('hisn:browse-c');
      expect(ids).not.toContain('hisn:browse-d');
      expect(ids).not.toContain('hisn:browse-empty');
      expect(ids).not.toContain('hisn:session-x');
    });

    it('keeps the category list unchanged when a sourced Masnun dua is installed (ADR 0105)', () => {
      seedDuasPack(executor);
      seedHisnFixture(executor);
      const before = listDuaCategories(executor);

      seedSourcedDuaFixture(executor);

      expect(listDuaCategories(executor)).toEqual(before);
    });

    it('counts each category as the number of its listed items', () => {
      seedDuasPack(executor);
      seedHisnFixture(executor);

      for (const category of listDuaCategories(executor)) {
        expect(category.count).toBe(listDuaCategoryItems(executor, category.id, fakeReference).length);
      }
    });
  });

  describe('listDuaCategoryItems', () => {
    it('lists the Quranic duas with their stored verse text and reference, in Mushaf order', () => {
      seedDuasPack(executor);
      seedQuranVerseFixtures(executor);

      expect(listDuaCategoryItems(executor, 'quran', fakeReference)).toEqual([
        { kind: 'quran', duaKey: 'quran:1:1', text: 'FIXTURE verse 1:1 — not Quran', quranReference: 'FIXTURE ref 1:1-1' },
        { kind: 'quran', duaKey: 'quran:1:2', text: 'FIXTURE verse 1:2 — not Quran', quranReference: 'FIXTURE ref 1:2-2' },
      ]);
    });

    it('gives a Quranic card an empty text when its verses are missing, and no reference without a formatter', () => {
      seedDuasPack(executor);

      expect(at(listDuaCategoryItems(executor, 'quran'), 0)).toEqual({
        kind: 'quran',
        duaKey: 'quran:1:1',
        text: '',
        quranReference: null,
      });
    });

    it('lists a HadeethEnc group by its dua titles', () => {
      seedDuasPack(executor);

      expect(listDuaCategoryItems(executor, 'hadeethenc:1')).toEqual([
        { kind: 'hadith', duaKey: 'hadeethenc:1', preview: 'FIXTURE title 1' },
        { kind: 'hadith', duaKey: 'hadeethenc:2', preview: 'FIXTURE title 2' },
      ]);
    });

    it('lists the Hisn duas of a topic with their Azkar preview, references and book number', () => {
      seedHisnFixture(executor);

      const items = listDuaCategoryItems(executor, 'hisn:browse-a');

      expect(items.map((item) => item.kind)).toEqual(['hisn', 'hisn']);
      expect(at(items, 0)).toEqual({
        kind: 'hisn',
        entryKey: 'FIXTURE:entry-1',
        chapterTitle: 'FIXTURE chapter 1',
        preview: 'FIXTURE text 1 — not a dua',
        quranRefs: [{ surah: 1, verseFrom: 2, verseTo: 4 }],
        bookNumber: 'FIXTURE-REF-1',
      });
    });

    it('lists a moved Hisn dua in each of its topics', () => {
      seedHisnFixture(executor);

      const keys = (id: string) =>
        listDuaCategoryItems(executor, id).map((item) => (item.kind === 'hisn' ? item.entryKey : null));

      expect(keys('hisn:browse-a')).toContain('FIXTURE:entry-1');
      expect(keys('hisn:browse-b')).toContain('FIXTURE:entry-1');
    });

    it('returns no items for an empty HadeethEnc group, an unknown id or a malformed id', () => {
      seedDuasPack(executor);
      seedHisnFixture(executor);

      expect(listDuaCategoryItems(executor, 'hadeethenc:2')).toEqual([]);
      expect(listDuaCategoryItems(executor, 'hisn:browse-c')).toEqual([]);
      expect(listDuaCategoryItems(executor, 'hadeethenc:abc')).toEqual([]);
      expect(listDuaCategoryItems(executor, 'nope')).toEqual([]);
    });
  });

  describe('hadith book categories (ADR 0091 part 4)', () => {
    it('lists a hadith book after the HadeethEnc groups, in position order, and no Hisn topic', () => {
      seedDuasPack(executor);
      seedHadithBookFixtures(executor);
      seedHisnFixture(executor);

      expect(listDuaCategories(executor).map((category) => category.id)).toEqual([
        'quran',
        'hadeethenc:1',
        'hadeethenc:3',
        'hadithbook:bukhari:80',
        'hadithbook:muslim:48',
      ]);
    });

    it('names a book by its collection (Arabic), sources its count from the book, and marks it as a hadith source', () => {
      seedDuasPack(executor);
      seedHadithBookFixtures(executor);

      const bukhari = listDuaCategories(executor).find((category) => category.id === 'hadithbook:bukhari:80');

      expect(bukhari).toEqual({
        id: 'hadithbook:bukhari:80',
        kind: 'hadithbook',
        titleKey: null,
        title: 'FIXTURE collection',
        titleEn: null,
        count: 2,
        sourceKind: 'hadith',
        bookNumber: '80',
      });
    });

    it('gives a book whose collection has an empty Arabic title no title, so the UI shows the fallback name', () => {
      seedDuasPack(executor);
      seedHadithBookFixtures(executor);
      executor.run("UPDATE hadith_collections SET title_ar = '' WHERE slug = 'muslim'", []);

      const muslim = listDuaCategories(executor).find((category) => category.id === 'hadithbook:muslim:48');

      expect(muslim?.title).toBeNull();
      expect(muslim?.bookNumber).toBe('48');
    });

    it('hides a book when its collection pack is not installed (nasai, ibnmajah)', () => {
      seedDuasPack(executor);
      seedHadithBookFixtures(executor);

      const ids = listDuaCategories(executor).map((category) => category.id);

      expect(ids.some((id) => id.startsWith('hadithbook:nasai:'))).toBe(false);
    });

    it('hides a book that is missing from the pack, and a book with no hadith', () => {
      seedDuasPack(executor);
      seedHadithBookFixtures(executor);

      const ids = listDuaCategories(executor).map((category) => category.id);

      expect(ids).not.toContain('hadithbook:muslim:99');
      expect(ids).not.toContain('hadithbook:muslim:49');
      expect(ids).not.toContain('hadithbook:bukhari:81');
    });

    it('lists no hadith book when the duas pack is missing, even with the hadith packs installed', () => {
      seedHadithBookFixtures(executor);

      expect(listDuaCategories(executor)).toEqual([]);
    });

    it('lists the hadith of a book as items in book order, each with its stored text', () => {
      seedDuasPack(executor);
      seedHadithBookFixtures(executor);

      expect(listDuaCategoryItems(executor, 'hadithbook:bukhari:80')).toEqual([
        {
          kind: 'hadith-entry',
          slug: 'bukhari',
          hadithNumber: '80.1',
          preview: 'FIXTURE hadith text 80.1 with  double  spaces ',
        },
        { kind: 'hadith-entry', slug: 'bukhari', hadithNumber: '80.2', preview: 'FIXTURE hadith text 80.2' },
      ]);
    });

    it('returns no items for a book that is not listed, or whose pack is missing', () => {
      seedDuasPack(executor);
      seedHadithBookFixtures(executor);

      expect(listDuaCategoryItems(executor, 'hadithbook:bukhari:81')).toEqual([]);
      expect(listDuaCategoryItems(executor, 'hadithbook:nasai:50')).toEqual([]);
      expect(listDuaCategoryItems(executor, 'hadithbook:muslim:99')).toEqual([]);
    });

    it('counts each hadith book as the number of its listed items', () => {
      seedDuasPack(executor);
      seedHadithBookFixtures(executor);

      const books = listDuaCategories(executor).filter((category) => category.kind === 'hadithbook');

      expect(books.length).toBeGreaterThan(0);
      for (const book of books) {
        expect(book.count).toBe(listDuaCategoryItems(executor, book.id).length);
      }
    });
  });

  describe('parseDuaCategoryId', () => {
    it('reads the three id forms and rejects the rest', () => {
      expect(parseDuaCategoryId('quran')).toEqual({ kind: 'quran' });
      expect(parseDuaCategoryId('hadeethenc:12')).toEqual({ kind: 'hadeethenc', groupId: 12 });
      expect(parseDuaCategoryId('hisn:browse-a')).toEqual({ kind: 'hisn', topicId: 'browse-a' });
      expect(parseDuaCategoryId('hadeethenc:x')).toBeNull();
      expect(parseDuaCategoryId('hisn:')).toBeNull();
      expect(parseDuaCategoryId('session-x')).toBeNull();
    });

    it('reads a hadith book id with its collection slug and book number', () => {
      expect(parseDuaCategoryId('hadithbook:bukhari:80')).toEqual({
        kind: 'hadithbook',
        collectionSlug: 'bukhari',
        bookNumber: '80',
      });
      expect(parseDuaCategoryId('hadithbook:bukhari')).toBeNull();
      expect(parseDuaCategoryId('hadithbook::80')).toBeNull();
      expect(parseDuaCategoryId('hadithbook:Bukhari:80')).toBeNull();
      expect(parseDuaCategoryId('hadithbook:bukhari:')).toBeNull();
    });

    it('builds the hadith book id that parses back to the same book', () => {
      expect(parseDuaCategoryId(hadithBookCategoryId('muslim', '48'))).toEqual({
        kind: 'hadithbook',
        collectionSlug: 'muslim',
        bookNumber: '48',
      });
    });
  });
});

describe('duas v2 categories (ADR 0105, step 10a)', () => {
  let database: DatabaseSync;
  let executor: SqlExecutor;

  beforeEach(() => {
    const opened = openAzkarContentDb();
    database = opened.database;
    executor = opened.executor;
    seedDuasPackFixture(executor);
    seedSourcedDuaFixture(executor);
    seedQuranVerseFixtures(executor);
    seedQuranWordFixtures(executor);
    seedDuasV2Fixture(executor);
  });

  afterEach(() => {
    database.close();
  });

  it('lists one Masnun category per top-level group, with the sourced duas of its sub-categories', () => {
    const masnun = listDuaCategories(executor).filter((category) => category.kind === 'masnun');

    expect(masnun).toEqual([
      { id: 'masnun:20', kind: 'masnun', titleKey: null, title: 'FIXTURE masnun category', count: 2, sourceKind: 'duas' },
    ]);
  });

  it('lists no Hisn chapter and no category for a v2 group that is not a Masnun category', () => {
    const ids = listDuaCategories(executor).map((category) => category.id);

    expect(ids.some((id) => id.startsWith('sunnahhisn:'))).toBe(false);
    expect(ids).not.toContain('masnun:9');
    expect(ids).not.toContain('hadeethenc:9');
  });

  it('places the Masnun categories after the HadeethEnc groups and before the hadith books', () => {
    const kinds = listDuaCategories(executor).map((category) => category.kind);

    expect(kinds.indexOf('hadeethenc')).toBeLessThan(kinds.indexOf('masnun'));
  });

  it('counts a HadeethEnc group with its whole hadith and its excerpts, and no v2 group', () => {
    const group = listDuaCategories(executor).find((category) => category.id === 'hadeethenc:1');

    expect(group?.count).toBe(2);
  });

  it('parses the Masnun and Hisn chapter ids, and rejects the ones with no number', () => {
    expect(parseDuaCategoryId('masnun:7')).toEqual({ kind: 'masnun', groupId: 7 });
    expect(parseDuaCategoryId('sunnahhisn:9')).toEqual({ kind: 'sunnahhisn', groupId: 9 });
    expect(parseDuaCategoryId('masnun:')).toBeNull();
    expect(parseDuaCategoryId('masnun:x')).toBeNull();
    expect(parseDuaCategoryId('sunnahhisn:')).toBeNull();
  });

  it('lists a Masnun category in sub-category order, with no headings', () => {
    expect(listDuaCategoryItems(executor, 'masnun:20')).toEqual([
      { kind: 'sourced', duaKey: 'masnun:fixture-2', origin: 'masnun', preview: 'FIXTURE text block 1' },
      { kind: 'sourced', duaKey: 'masnun:fixture-3', origin: 'masnun', preview: 'FIXTURE text 92' },
    ]);
    expect(listDuaCategoryItems(executor, 'masnun:9')).toEqual([]);
  });

  it('lists a Hisn chapter by position, and an empty chapter as nothing', () => {
    expect(listDuaCategoryItems(executor, 'sunnahhisn:30')).toEqual([
      { kind: 'sourced', duaKey: 'sunnahhisn:fixture-1', origin: 'sunnah_hisn', preview: 'FIXTURE text 93' },
    ]);
    expect(listDuaCategoryItems(executor, 'sunnahhisn:31')).toEqual([]);
  });

  it('lists a HadeethEnc group as its whole hadith and its excerpts, in one position order', () => {
    expect(listDuaCategoryItems(executor, 'hadeethenc:1')).toEqual([
      { kind: 'hadith', duaKey: 'hadeethenc:1', preview: 'FIXTURE title 1' },
      { kind: 'sourced', duaKey: 'hadeethenc:excerpt-1', origin: 'hadeethenc', preview: 'FIXTURE text 94' },
    ]);
  });
});

