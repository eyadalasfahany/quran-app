import type { DatabaseSync } from 'node:sqlite';

import type { SqlExecutor } from '@/core/db/sql-executor';
import { listHisnDuaTopics } from '@/features/azkar/data';

import { at, openAzkarContentDb } from '../../../../jest/azkar-test-db';
import {
  seedDuasPackFixture,
  seedDuasV2Fixture,
  seedHadithBookFixtures,
  seedQuranVerseFixtures,
  seedSourcedDuaFixture,
} from '../../../../jest/duas-pack-fixtures';
import { seedHisnFixture } from '../../../../jest/hisn-dua-fixtures';
import { duaTopicCategoryId, listDuaCategories, listDuaCategoryItems, parseDuaCategoryId } from './categories';
import { listDuaTopicItems, listDuaTopics } from './topics';

const DUAS_RESOURCE_ID = 50;
const BUKHARI_RESOURCE_ID = 60;

/** A quranic-reference formatter for the tests: the surah and verse numbers, never verse text. */
const fakeReference = (ref: { surah: number; verseFrom: number; verseTo: number }) =>
  `FIXTURE ref ${ref.surah}:${ref.verseFrom}-${ref.verseTo}`;

/** Installs a duas pack with two Quranic duas (quran:1:1, quran:1:2) and their placeholder verses. */
function seedQuranicDuas(executor: SqlExecutor): void {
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
  seedQuranVerseFixtures(executor);
}

/** Two chapters of the bukhari book 80: chapter 1 holds two hadiths, chapter 2 none. */
function seedHadithChapters(executor: SqlExecutor): void {
  executor.run(
    `INSERT INTO hadith_chapters (resource_id, id, book_id, chapter_number, source_chapter_key, title_ar, title_en, position, hadith_count)
     VALUES (?, 1, 1, 1, NULL, 'FIXTURE chapter 1', NULL, 1, 2),
            (?, 2, 1, 2, NULL, 'FIXTURE chapter 2', NULL, 2, 0)`,
    [BUKHARI_RESOURCE_ID, BUKHARI_RESOURCE_ID],
  );
}

function link(executor: SqlExecutor, topicId: string, kind: string, key: string, position: number): void {
  executor.run(
    'INSERT INTO dua_topic_links (resource_id, id, topic_id, target_kind, target_key, position) VALUES (?, ?, ?, ?, ?, ?)',
    [DUAS_RESOURCE_ID, position, topicId, kind, key, position],
  );
}

describe('duas topics', () => {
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

  it('lists no topic and no item when no pack is installed', () => {
    expect(listDuaTopics(executor)).toEqual([]);
    expect(listDuaTopicItems(executor, 'prayer', fakeReference)).toEqual([]);
  });

  it('lists a topic with a Quranic dua alone, and skips a link whose key is absent from the pack', () => {
    seedQuranicDuas(executor);
    link(executor, 'prayer', 'quran', 'quran:1:1', 1);
    link(executor, 'prayer', 'quran', 'quran:9:9', 2);

    expect(listDuaTopics(executor)).toEqual([{ id: 'prayer', count: 1 }]);
    expect(listDuaTopicItems(executor, 'prayer', fakeReference)).toEqual([
      {
        kind: 'quran',
        duaKey: 'quran:1:1',
        text: 'FIXTURE verse 1:1 — not Quran',
        quranReference: 'FIXTURE ref 1:1-1',
      },
    ]);
  });

  it('lists a topic with a hadith dua-book chapter alone, and skips an empty or unresolved chapter', () => {
    seedQuranicDuas(executor);
    seedHadithBookFixtures(executor);
    seedHadithChapters(executor);
    link(executor, 'fasting', 'hadith_chapter', 'hadithchapter:bukhari:80:1', 1);
    link(executor, 'fasting', 'hadith_chapter', 'hadithchapter:bukhari:80:2', 2);
    link(executor, 'fasting', 'hadith_chapter', 'hadithchapter:bukhari:99:1', 3);

    expect(listDuaTopics(executor)).toEqual([{ id: 'fasting', count: 1 }]);
    expect(listDuaTopicItems(executor, 'fasting', fakeReference)).toEqual([
      {
        kind: 'hadith-chapter',
        slug: 'bukhari',
        bookNumber: '80',
        chapterNumber: 1,
        bookId: 1,
        chapterId: 1,
        title: 'FIXTURE chapter 1',
        count: 2,
      },
    ]);
  });

  it('shows the nearest earlier chapter title for a generic «باب منه» chapter, never the generic title itself', () => {
    seedQuranicDuas(executor);
    seedHadithBookFixtures(executor);
    seedHadithChapters(executor);
    // Book 80: chapter 1 «FIXTURE chapter 1», then «باب منه», «باب منه.» and «FIXTURE title B» (fixture titles only).
    executor.run(`UPDATE hadith_chapters SET title_ar = 'باب منه', hadith_count = 1 WHERE resource_id = ? AND id = 2`, [BUKHARI_RESOURCE_ID]);
    executor.run(
      `INSERT INTO hadith_chapters (resource_id, id, book_id, chapter_number, source_chapter_key, title_ar, title_en, position, hadith_count)
       VALUES (?, 10, 1, 3, NULL, 'باب منه.', NULL, 10, 1), (?, 11, 1, 4, NULL, 'FIXTURE title B', NULL, 11, 1)`,
      [BUKHARI_RESOURCE_ID, BUKHARI_RESOURCE_ID],
    );
    link(executor, 'fasting', 'hadith_chapter', 'hadithchapter:bukhari:80:2', 1);
    link(executor, 'fasting', 'hadith_chapter', 'hadithchapter:bukhari:80:3', 2);
    link(executor, 'fasting', 'hadith_chapter', 'hadithchapter:bukhari:80:4', 3);
    link(executor, 'fasting', 'hadith_chapter', 'hadithchapter:bukhari:80:1', 4);

    expect(listDuaTopicItems(executor, 'fasting', fakeReference).map((item) => item.kind === 'hadith-chapter' && item.title)).toEqual([
      'FIXTURE chapter 1',
      'FIXTURE chapter 1',
      'FIXTURE title B',
      'FIXTURE chapter 1',
    ]);
  });

  it('shows the book title for a generic chapter with no earlier chapter of its own', () => {
    seedQuranicDuas(executor);
    seedHadithBookFixtures(executor);
    seedHadithChapters(executor);
    executor.run(`UPDATE hadith_chapters SET title_ar = 'باب منه' WHERE resource_id = ? AND id = 1`, [BUKHARI_RESOURCE_ID]);
    executor.run(`UPDATE hadith_books SET title_ar = 'FIXTURE book title' WHERE resource_id = ? AND id = 1`, [BUKHARI_RESOURCE_ID]);
    link(executor, 'fasting', 'hadith_chapter', 'hadithchapter:bukhari:80:1', 1);

    expect(listDuaTopicItems(executor, 'fasting', fakeReference)).toEqual([
      expect.objectContaining({ kind: 'hadith-chapter', title: 'FIXTURE book title' }),
    ]);
  });

  it('lists no Hisn topic on the home feed (ADR 0105 addendum), though its items stay reachable by topic', () => {
    seedHisnFixture(executor);
    const hisn = listHisnDuaTopics(executor);
    const first = at(hisn, 0);

    expect(listDuaTopics(executor)).toEqual([]);
    expect(listDuaTopicItems(executor, first.id, fakeReference).every((item) => item.kind === 'hisn')).toBe(true);
  });

  it('counts a topic across its three sources', () => {
    seedQuranicDuas(executor);
    seedHadithBookFixtures(executor);
    seedHadithChapters(executor);
    seedHisnFixture(executor);
    const hisn = at(listHisnDuaTopics(executor), 0);
    link(executor, hisn.id, 'quran', 'quran:1:1', 1);
    link(executor, hisn.id, 'hadith_chapter', 'hadithchapter:bukhari:80:1', 2);

    // The Hisn duas no longer count toward a topic; only the Quranic and hadith links do (ADR 0105 addendum).
    expect(listDuaTopics(executor)).toContainEqual({ id: hisn.id, count: 2 });
    expect(listDuaTopicItems(executor, hisn.id, fakeReference).map((item) => item.kind)).toEqual(['quran', 'hadith-chapter']);
  });

  it('shows an item in its topic and still in its source category', () => {
    seedQuranicDuas(executor);
    link(executor, 'prayer', 'quran', 'quran:1:2', 1);

    const inQuran = listDuaCategoryItems(executor, 'quran', fakeReference).map((item) => item.kind === 'quran' && item.duaKey);
    const inTopic = listDuaCategoryItems(executor, duaTopicCategoryId('prayer'), fakeReference).map((item) => item.kind === 'quran' && item.duaKey);

    expect(inQuran).toContain('quran:1:2');
    expect(inTopic).toEqual(['quran:1:2']);
    expect(listDuaCategories(executor).map((category) => category.id)).toContain('quran');
  });

  it('parses a topic route id and rejects an empty topic', () => {
    expect(parseDuaCategoryId('topic:prayer')).toEqual({ kind: 'topic', topicId: 'prayer' });
    expect(parseDuaCategoryId('topic:')).toBeNull();
  });
});

/**
 * Duas v2 dua links (ADR 0105 addendum): a `dua` link names a dua key of the pack, a Hisn dua under its topic. The fixture
 * is the v2 pack: sourced items 91, 92 and 93, and a Quran span (95) in the Masnun sub-category 21.
 */
describe('dua topic links (ADR 0105 addendum)', () => {
  let database: DatabaseSync;
  let executor: SqlExecutor;

  beforeEach(() => {
    const opened = openAzkarContentDb();
    database = opened.database;
    executor = opened.executor;
    seedDuasPackFixture(executor);
    seedSourcedDuaFixture(executor);
    seedDuasV2Fixture(executor);
    executor.run(
      `INSERT INTO dua_items (resource_id, id, dua_key, kind, group_id, position) VALUES (?, 95, 'masnun:fixture-quran', 'quran', 21, 95)`,
      [DUAS_RESOURCE_ID],
    );
    executor.run(
      `INSERT INTO dua_quran_spans (resource_id, item_id, surah, verse_from, verse_to, word_from, word_to) VALUES (?, 95, 1, 1, NULL, NULL, NULL)`,
      [DUAS_RESOURCE_ID],
    );
  });

  afterEach(() => {
    database.close();
  });

  it('counts a dua link whose key is a sourced dua of the pack', () => {
    link(executor, 'prayer', 'dua', 'sunnahhisn:fixture-1', 1);

    expect(listDuaTopics(executor)).toContainEqual({ id: 'prayer', count: 1 });
  });

  it('counts nothing for a dua link whose key is not in the pack', () => {
    link(executor, 'prayer', 'dua', 'sunnahhisn:missing-1', 1);

    expect(listDuaTopics(executor)).toEqual([]);
    expect(listDuaTopicItems(executor, 'prayer', fakeReference)).toEqual([]);
  });

  it('lists the linked duas in link position order, as sourced cards', () => {
    link(executor, 'prayer', 'dua', 'masnun:fixture-2', 2);
    link(executor, 'prayer', 'dua', 'sunnahhisn:fixture-1', 1);

    const items = listDuaTopicItems(executor, 'prayer', fakeReference);

    expect(items.map((item) => (item.kind === 'sourced' ? item.duaKey : item.kind))).toEqual([
      'sunnahhisn:fixture-1',
      'masnun:fixture-2',
    ]);
    expect(items.every((item) => item.kind === 'sourced')).toBe(true);
  });

  it('lists a linked Quran span as a Quran card, after the other linked duas', () => {
    link(executor, 'prayer', 'dua', 'masnun:fixture-quran', 1);
    link(executor, 'prayer', 'dua', 'sunnahhisn:fixture-1', 2);

    const items = listDuaTopicItems(executor, 'prayer', fakeReference);

    expect(items.map((item) => item.kind)).toEqual(['quran', 'sourced']);
    expect(items[0]).toMatchObject({ kind: 'quran', duaKey: 'masnun:fixture-quran', quranReference: 'FIXTURE ref 1:1-1' });
  });

  it('counts one dua linked to two topics once in each, and lists it in each topic', () => {
    link(executor, 'morning-topic', 'dua', 'sunnahhisn:fixture-1', 1);
    link(executor, 'evening-topic', 'dua', 'sunnahhisn:fixture-1', 2);

    expect(listDuaTopics(executor)).toEqual([
      { id: 'morning-topic', count: 1 },
      { id: 'evening-topic', count: 1 },
    ]);
    for (const topic of ['morning-topic', 'evening-topic']) {
      expect(listDuaTopicItems(executor, topic, fakeReference).map((item) => item.kind)).toEqual(['sourced']);
    }
  });
});
