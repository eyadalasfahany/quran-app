import type { DatabaseSync } from 'node:sqlite';

import type { SqlExecutor } from '@/core/db/sql-executor';

import { openAzkarContentDb } from '../../../../jest/azkar-test-db';
import {
  DUAS_FIXTURE_RESOURCE_ID,
  seedDuasPackFixture,
  seedDuasV2Fixture,
  seedHadithBookFixtures,
  seedQuranVerseFixtures,
  seedQuranWordFixtures,
  seedSourcedDuaFixture,
} from '../../../../jest/duas-pack-fixtures';
import { listQuranicDuas } from './content-repository';
import {
  duaFavoriteKeys,
  getSourcedDua,
  getSourcedHadith,
  getSourcedHadithRef,
  listSourcedInGroup,
  listSourcedInMasnunCategory,
  listSunnahHisnChapters,
  resolveDuaKey,
  resolveSourcedQuranVerses,
  sourcedPreview,
} from './sourced-repository';

/** Every placeholder: no dua or hadith text is written here. */
const PLACEHOLDER_WORDS_2_3 = 'كلمة٢ كلمة٣';

function seedV2(executor: SqlExecutor): void {
  seedDuasPackFixture(executor);
  seedSourcedDuaFixture(executor);
  seedQuranVerseFixtures(executor);
  seedQuranWordFixtures(executor);
  seedDuasV2Fixture(executor);
}

describe('sourced repository (ADR 0105)', () => {
  let database: DatabaseSync;
  let executor: SqlExecutor;

  beforeEach(() => {
    const opened = openAzkarContentDb();
    database = opened.database;
    executor = opened.executor;
    seedV2(executor);
  });

  afterEach(() => {
    database.close();
  });

  it('reads a sourced dua with its segments in position order, and no hadith row', () => {
    const dua = getSourcedDua(executor, 'masnun:fixture-2');

    expect(dua).toMatchObject({
      itemId: 91,
      duaKey: 'masnun:fixture-2',
      origin: 'masnun',
      groupId: 21,
      textAr: 'FIXTURE text block 1',
      instructionAr: null,
      textEn: null,
      reference: 'FIXTURE reference',
      hasFullHadith: false,
    });
    expect(dua?.segments.map((segment) => [segment.position, segment.kind])).toEqual([
      [1, 'text'],
      [2, 'quran'],
    ]);
  });

  it('reads a dua without segments, with an English meaning and an instruction when stored', () => {
    expect(getSourcedDua(executor, 'masnun:fixture-3')).toMatchObject({ segments: [], textEn: null, instructionAr: null });

    executor.run(`UPDATE dua_sourced_texts SET text_en = 'FIXTURE english 92', instruction_ar = 'FIXTURE instruction 92' WHERE item_id = 92`);

    expect(getSourcedDua(executor, 'masnun:fixture-3')).toMatchObject({
      textEn: 'FIXTURE english 92',
      instructionAr: 'FIXTURE instruction 92',
    });
  });

  it('follows one alias hop, and only one', () => {
    executor.run(`INSERT INTO dua_key_aliases (resource_id, old_key, new_key) VALUES (50, 'masnun:old-92', 'masnun:fixture-3')`);
    executor.run(`INSERT INTO dua_key_aliases (resource_id, old_key, new_key) VALUES (50, 'masnun:old-2', 'masnun:old-92')`);

    expect(resolveDuaKey(executor, 'masnun:old-92')).toBe('masnun:fixture-3');
    expect(getSourcedDua(executor, 'masnun:old-92')?.duaKey).toBe('masnun:fixture-3');
    expect(resolveDuaKey(executor, 'masnun:old-2')).toBe('masnun:old-92');
    expect(getSourcedDua(executor, 'masnun:old-2')).toBeUndefined();
    expect(resolveDuaKey(executor, 'masnun:unknown')).toBe('masnun:unknown');
  });

  it('lists the old keys of a dua with the dua itself, for one favourite', () => {
    executor.run(`INSERT INTO dua_key_aliases (resource_id, old_key, new_key) VALUES (50, 'masnun:old-92', 'masnun:fixture-3')`);

    expect(duaFavoriteKeys(executor, 'masnun:fixture-3')).toEqual(['masnun:fixture-3', 'masnun:old-92']);
    expect(duaFavoriteKeys(executor, 'masnun:fixture-2')).toEqual(['masnun:fixture-2']);
  });

  it('returns an excerpt its own hadith row, and nothing for any other sourced dua', () => {
    expect(getSourcedHadith(executor, 'hadeethenc:excerpt-1')).toMatchObject({
      duaKey: 'hadeethenc:excerpt-1',
      title: 'FIXTURE excerpt title',
      index: 1,
      total: 1,
    });
    expect(getSourcedHadith(executor, 'masnun:fixture-3')).toBeUndefined();
    expect(getSourcedDua(executor, 'hadeethenc:excerpt-1')?.hasFullHadith).toBe(true);
  });

  it('returns no hadith reference without a ref row, the state the pack is in today', () => {
    expect(getSourcedHadithRef(executor, 'masnun:fixture-3')).toBeUndefined();
  });

  it('returns a ref only when the hadith pack has that hadith', () => {
    seedHadithBookFixtures(executor);
    executor.run(
      `INSERT INTO dua_collection_refs (resource_id, id, item_id, collection_slug, hadith_number) VALUES
         (50, 1, 92, 'bukhari', '80.1'),
         (50, 2, 92, 'bukhari', '99.9')`,
    );

    expect(getSourcedHadithRef(executor, 'masnun:fixture-3')).toEqual({ slug: 'bukhari', hadithNumber: '80.1' });

    executor.run(`DELETE FROM dua_collection_refs WHERE id = 1`);
    expect(getSourcedHadithRef(executor, 'masnun:fixture-3')).toBeUndefined();
  });

  it('lists a Masnun category by sub-category position, then item position, with previews and no Quran quote', () => {
    expect(listSourcedInMasnunCategory(executor, 20)).toEqual([
      { duaKey: 'masnun:fixture-2', position: 91, groupId: 21, origin: 'masnun', preview: 'FIXTURE text block 1' },
      { duaKey: 'masnun:fixture-3', position: 92, groupId: 22, origin: 'masnun', preview: 'FIXTURE text 92' },
    ]);
    expect(listSourcedInMasnunCategory(executor, 9)).toEqual([]);
  });

  it('lists a group in position order', () => {
    expect(listSourcedInGroup(executor, 30).map((dua) => dua.duaKey)).toEqual(['sunnahhisn:fixture-1']);
  });

  it('lists only the Hisn chapters that hold a dua, in chapter order', () => {
    expect(listSunnahHisnChapters(executor)).toEqual([{ id: 30, title: 'FIXTURE chapter 1', position: 30, count: 1 }]);
  });

  it('previews a sourced dua with segments by its text blocks only', () => {
    expect(sourcedPreview(executor, { resourceId: 50, itemId: 91, textAr: 'FIXTURE text block 1' })).toBe('FIXTURE text block 1');
    expect(sourcedPreview(executor, { resourceId: 50, itemId: 92, textAr: 'FIXTURE text 92' })).toBe('FIXTURE text 92');
  });

  it('reads a Quran quote of a sourced dua as the exact word slice of content.db, keyed by segment', () => {
    const dua = getSourcedDua(executor, 'masnun:fixture-2');
    const verses = resolveSourcedQuranVerses(executor, 91, 50, dua?.segments ?? []);

    expect(verses.get('91:2')).toEqual([PLACEHOLDER_WORDS_2_3]);
    expect([...verses.keys()]).toEqual(['91:2']);
  });

  it('maps a quote that does not resolve to an empty list, never the whole verse', () => {
    executor.run(`UPDATE dua_sourced_segments SET word_to = 9 WHERE item_id = 91 AND position = 2`);
    const dua = getSourcedDua(executor, 'masnun:fixture-2');

    expect(resolveSourcedQuranVerses(executor, 91, 50, dua?.segments ?? []).get('91:2')).toEqual([]);
  });

  it('returns empty results, and never throws, when the new tables are empty', () => {
    const opened = openAzkarContentDb();
    try {
      seedDuasPackFixture(opened.executor);

      expect(listSourcedInMasnunCategory(opened.executor, 20)).toEqual([]);
      expect(listSourcedInGroup(opened.executor, 1)).toEqual([]);
      expect(listSunnahHisnChapters(opened.executor)).toEqual([]);
      expect(getSourcedDua(opened.executor, 'masnun:fixture-2')).toBeUndefined();
      expect(getSourcedHadith(opened.executor, 'hadeethenc:excerpt-1')).toBeUndefined();
      expect(getSourcedHadithRef(opened.executor, 'masnun:fixture-2')).toBeUndefined();
      expect(duaFavoriteKeys(opened.executor, 'masnun:fixture-2')).toEqual(['masnun:fixture-2']);
    } finally {
      opened.database.close();
    }
  });

  it('returns empty results when no duas pack is installed', () => {
    const opened = openAzkarContentDb();
    try {
      expect(listSunnahHisnChapters(opened.executor)).toEqual([]);
      expect(resolveDuaKey(opened.executor, 'x')).toBe('x');
    } finally {
      opened.database.close();
    }
  });
});

/**
 * A Quran span that a Masnun sub-category holds (ADR 0105 addendum): a `quran` item with a group, placed after the
 * sourced item 91 of sub-category 21. Its span is a whole verse (verse 1 of chapter 1, placeholder text only).
 */
function seedGroupQuranSpan(executor: SqlExecutor): void {
  executor.run(
    `INSERT INTO dua_items (resource_id, id, dua_key, kind, group_id, position) VALUES (?, 95, 'masnun:fixture-quran', 'quran', 21, 95)`,
    [DUAS_FIXTURE_RESOURCE_ID],
  );
  executor.run(
    `INSERT INTO dua_quran_spans (resource_id, item_id, surah, verse_from, verse_to, word_from, word_to) VALUES (?, 95, 1, 1, NULL, NULL, NULL)`,
    [DUAS_FIXTURE_RESOURCE_ID],
  );
}

describe('Quran spans in Masnun and Hisn groups (ADR 0105 addendum)', () => {
  let database: DatabaseSync;
  let executor: SqlExecutor;

  beforeEach(() => {
    const opened = openAzkarContentDb();
    database = opened.database;
    executor = opened.executor;
    seedV2(executor);
    seedGroupQuranSpan(executor);
  });

  afterEach(() => {
    database.close();
  });

  it('lists a group Quran span with the sourced duas of its category, in sub-category and item position', () => {
    const keys = listSourcedInMasnunCategory(executor, 20).map((entry) => entry.duaKey);

    // Sub-category 21 (item 91, then the span 95), then sub-category 22 (item 92).
    expect(keys).toEqual(['masnun:fixture-2', 'masnun:fixture-quran', 'masnun:fixture-3']);
    const span = listSourcedInMasnunCategory(executor, 20)[1];
    expect(span).toEqual({
      duaKey: 'masnun:fixture-quran',
      position: 95,
      groupId: 21,
      quranSpan: { surah: 1, verseFrom: 1, verseTo: null, wordFrom: null, wordTo: null },
    });
  });

  it('lists a group Quran span in its own group list, and no Quranic-category entry for it', () => {
    expect(listSourcedInGroup(executor, 21).map((entry) => entry.duaKey)).toEqual(['masnun:fixture-2', 'masnun:fixture-quran']);
    expect(listQuranicDuas(executor).map((dua) => dua.duaKey)).not.toContain('masnun:fixture-quran');
  });

  it('reads a group Quran span as a sourced detail with one Quran segment and no text', () => {
    const detail = getSourcedDua(executor, 'masnun:fixture-quran');

    expect(detail).toMatchObject({
      duaKey: 'masnun:fixture-quran',
      origin: 'masnun',
      groupId: 21,
      textAr: '',
      hasFullHadith: false,
      segments: [
        {
          position: 1,
          kind: 'quran',
          textAr: null,
          quranSurah: 1,
          quranVerseFrom: 1,
          quranVerseTo: null,
          wordFrom: null,
          wordTo: null,
        },
      ],
    });
  });
});
