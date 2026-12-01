import type { DatabaseSync } from 'node:sqlite';

import type { SqlExecutor } from '@/core/db/sql-executor';

import { openAzkarContentDb } from '../../../../jest/azkar-test-db';
import {
  DUAS_FIXTURE_RESOURCE_ID,
  HADITH_TEXT_1,
  seedDuasFixtures,
  seedDuasV2Fixture,
  seedHadithBookFixtures,
  seedSourcedDuaFixture,
} from '../../../../jest/duas-pack-fixtures';
import type { DuaCategory } from './model';
import { searchDuas } from './search';

const LABELS: Record<string, string> = {
  quran: 'FIXTURE quran duas',
  'hadeethenc:1': 'FIXTURE group one',
  'topic:fixture-topic': 'FIXTURE topic',
};
const labelOf = (category: DuaCategory) => LABELS[category.id] ?? category.id;

const KIND_ORDER: Record<string, number> = { quran: 0, hadith: 1 };

describe('searchDuas', () => {
  let database: DatabaseSync;
  let executor: SqlExecutor;

  beforeEach(() => {
    const opened = openAzkarContentDb();
    database = opened.database;
    executor = opened.executor;
    seedDuasFixtures(executor);
  });

  afterEach(() => {
    database.close();
  });

  it('matches a hadith book category by its name, as a category (ADR 0091 part 4)', () => {
    seedHadithBookFixtures(executor);
    const labelByTitle = (category: DuaCategory) => category.title ?? category.id;

    const result = searchDuas(executor, 'FIXTURE collection', labelByTitle);

    // Both books of the two installed collections are named after their collection, so the name matches both.
    expect(result.categories.map((match) => match.category.id)).toEqual(['hadithbook:bukhari:80', 'hadithbook:muslim:48']);
    expect(result.categories.every((match) => match.category.kind === 'hadithbook')).toBe(true);
  });

  it('returns nothing for an empty or blank query', () => {
    expect(searchDuas(executor, '', labelOf)).toEqual({ categories: [], duas: [] });
    expect(searchDuas(executor, '   ', labelOf)).toEqual({ categories: [], duas: [] });
  });

  it('lists a Duas home topic tile as a category, with its count, under its topic route id', () => {
    executor.run(
      `INSERT INTO dua_topic_links (resource_id, id, topic_id, target_kind, target_key, position) VALUES (?, 900, 'fixture-topic', 'quran', 'quran:1:1', 900)`,
      [DUAS_FIXTURE_RESOURCE_ID],
    );

    const result = searchDuas(executor, 'FIXTURE topic', labelOf);

    expect(result.categories).toEqual([
      expect.objectContaining({ category: expect.objectContaining({ id: 'topic:fixture-topic', kind: 'topic', count: 1 }), label: 'FIXTURE topic' }),
    ]);
  });

  it('lists nothing for a topic with no item, and no Hisn topic from the Azkar pack', () => {
    expect(searchDuas(executor, 'FIXTURE topic', labelOf).categories).toEqual([]);
    expect(searchDuas(executor, 'topic alpha', labelOf).categories).toEqual([]);
  });

  it('finds a HadeethEnc dua by its text, with the match highlighted and its group as category', () => {
    const { duas } = searchDuas(executor, 'تجريبي', labelOf);

    const hadith = duas.find((hit) => hit.kind === 'hadith' && hit.duaKey === 'hadeethenc:1');
    expect(hadith).toMatchObject({ kind: 'hadith', categoryId: 'hadeethenc:1', preview: HADITH_TEXT_1 });
    const range = hadith?.kind === 'hadith' ? hadith.highlight : null;
    expect(range && HADITH_TEXT_1.slice(range.start, range.end)).toBe('تجريبي');
  });

  it('matches Arabic regardless of harakat and alef forms, as Azkar search does', () => {
    // The query has harakat (stripped) and the text has «إ» (folded to «ا»); both sides are normalised before matching.
    const withHarakat = searchDuas(executor, 'دُعَاءً', labelOf).duas.map((hit) => hit.key);
    expect(withHarakat).toContain('hadith:hadeethenc:1');

    const alefVariant = searchDuas(executor, 'الى', labelOf).duas.map((hit) => hit.key);
    expect(alefVariant).toContain('hadith:hadeethenc:1');
  });

  it('gives a HadeethEnc dua outside every group no category', () => {
    const hit = searchDuas(executor, 'بلا مجموعة', labelOf).duas.find((candidate) => candidate.kind === 'hadith');
    expect(hit).toMatchObject({ duaKey: 'hadeethenc:2', categoryId: null });
  });

  it('finds a Quranic dua by its surah name only, with no verse text', () => {
    const { duas } = searchDuas(executor, 'surah one', labelOf);

    expect(duas).toEqual([
      expect.objectContaining({ kind: 'quran', duaKey: 'quran:1:1', categoryId: 'quran', surah: 1, verseFrom: 1, verseTo: 1 }),
    ]);
  });

  it('never searches Azkar Hisn text: an Azkar entry is not a Duas hit', () => {
    // 'text 1' is an Azkar entry's text in the fixture; the Duas search reads only the Duas packs.
    expect(searchDuas(executor, 'text 1', labelOf).duas).toEqual([]);
    expect(searchDuas(executor, 'text 5', labelOf).duas).toEqual([]);
  });

  it('orders Quranic duas, then HadeethEnc', () => {
    const kinds = searchDuas(executor, 'FIXTURE', labelOf).duas.map((hit) => hit.kind);

    expect(kinds).toEqual([...kinds].sort((a, b) => (KIND_ORDER[a] ?? 9) - (KIND_ORDER[b] ?? 9)));
    expect(kinds[0]).toBe('quran');
  });

  it('caps the results at the limit', () => {
    expect(searchDuas(executor, 'تجريبي', labelOf, 1).duas).toHaveLength(1);
  });

  it('finds the same Duas hits whether or not the azkar pack is installed', () => {
    executor.run(`DELETE FROM installed_resources WHERE "group" = 'azkar'`);

    expect(searchDuas(executor, 'تجريبي', labelOf).duas.map((hit) => hit.kind)).toEqual(['hadith', 'hadith']);
    expect(searchDuas(executor, 'text 1', labelOf).duas).toEqual([]);
  });

  it('shows no dua when no duas pack is installed', () => {
    executor.run(`DELETE FROM installed_resources WHERE "group" = 'duas'`);

    expect(searchDuas(executor, 'تجريبي', labelOf).duas).toEqual([]);
    expect(searchDuas(executor, 'surah one', labelOf).duas).toEqual([]);
  });

  it('finds nothing for a query that matches nothing', () => {
    expect(searchDuas(executor, 'لا شيء يطابق', labelOf)).toEqual({ categories: [], duas: [] });
  });
});

describe('searchDuas over duas v2 sourced duas (ADR 0105, step 10a)', () => {
  let database: DatabaseSync;
  let executor: SqlExecutor;

  beforeEach(() => {
    const opened = openAzkarContentDb();
    database = opened.database;
    executor = opened.executor;
    seedDuasFixtures(executor);
    seedSourcedDuaFixture(executor);
    seedDuasV2Fixture(executor);
  });

  afterEach(() => {
    database.close();
  });

  const sourcedHits = (query: string, limit?: number) =>
    searchDuas(executor, query, labelOf, limit).duas.filter((hit) => hit.kind === 'sourced');

  it('finds a sourced dua by its text, with its Masnun category through the sub-category parent', () => {
    expect(sourcedHits('FIXTURE text 92')).toEqual([
      expect.objectContaining({ kind: 'sourced', duaKey: 'masnun:fixture-3', categoryId: 'masnun:20', preview: 'FIXTURE text 92' }),
    ]);
  });

  it('previews a dua with a Quran quote by its text blocks only, and never searches the quote', () => {
    expect(sourcedHits('FIXTURE text block')).toEqual([
      expect.objectContaining({ duaKey: 'masnun:fixture-2', preview: 'FIXTURE text block 1' }),
    ]);
    expect(sourcedHits('كلمة٢')).toEqual([]);
  });

  it('gives an excerpt its HadeethEnc group and a Hisn chapter dua its chapter', () => {
    expect(sourcedHits('FIXTURE text 94')).toEqual([expect.objectContaining({ duaKey: 'hadeethenc:excerpt-1', categoryId: 'hadeethenc:1' })]);
    expect(sourcedHits('FIXTURE text 93')).toEqual([expect.objectContaining({ duaKey: 'sunnahhisn:fixture-1', categoryId: 'sunnahhisn:30' })]);
  });

  it('gives a dua with no sub-category a null category, but still finds it', () => {
    expect(sourcedHits('نص تجريبي')).toEqual([expect.objectContaining({ duaKey: 'masnun:fixture-1', categoryId: null })]);
  });

  it('does not match a Masnun category by its name: its duas are found through their topics', () => {
    const byTitle = (category: DuaCategory) => category.title ?? category.id;

    expect(searchDuas(executor, 'FIXTURE masnun category', byTitle).categories).toEqual([]);
  });

  it('finds a sourced dua by its English text, case-insensitively, and previews the English text', () => {
    executor.run(`UPDATE dua_sourced_texts SET text_en = 'FIXTURE meaning one' WHERE item_id = 92`);

    expect(sourcedHits('fixture MEANING one')).toEqual([
      expect.objectContaining({ duaKey: 'masnun:fixture-3', categoryId: 'masnun:20', preview: 'FIXTURE meaning one' }),
    ]);
    expect(sourcedHits('FIXTURE meaning two')).toEqual([]);
  });

  it('orders Masnun, then Hisn, then excerpts, and respects the limit', () => {
    expect(sourcedHits('FIXTURE text').map((hit) => hit.kind === 'sourced' && hit.duaKey)).toEqual([
      'masnun:fixture-2',
      'masnun:fixture-3',
      'sunnahhisn:fixture-1',
      'hadeethenc:excerpt-1',
    ]);
    expect(searchDuas(executor, 'FIXTURE text', labelOf, 1).duas).toHaveLength(1);
  });
});
