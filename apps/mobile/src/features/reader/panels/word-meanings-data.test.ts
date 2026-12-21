import type { SqlExecutor } from '@/core/db/sql-executor';

import { openReaderTestContent } from '../../../../jest/reader-test-db';
import { entryQuranWords, highlightedPositions, loadWordMeanings } from './word-meanings-data';

// Invented placeholder rows only (ADR 0123 tests): Latin words and «معنى» meanings, never real entries.
const RESOURCE_ID = 77;

function install(db: SqlExecutor, group: string, resourceId: number): void {
  db.run(
    `INSERT INTO installed_resources (resource_id, "group", version, sha256, last_checked_at, change_cursor)
     VALUES (?, ?, 1, 'sha', 0, NULL)`,
    [resourceId, group],
  );
}

describe('word meanings data', () => {
  let db: SqlExecutor;

  beforeAll(async () => {
    db = (await openReaderTestContent()).executor;
    // Verse ids 1 and 2 are 1:1 and 1:2. Entry 3 starts in ayah 1 and ends in ayah 2.
    db.run(
      `INSERT INTO word_meanings (resource_id, id, verse_id, ordinal, first_verse_id, first_position, last_verse_id, last_position, word, meaning)
       VALUES
         (${RESOURCE_ID}, 1, 1, 1, 1, 2, 1, 2, 'WORD A', 'معنى أ'),
         (${RESOURCE_ID}, 2, 1, 2, 1, 3, 1, 4, 'WORD B', 'معنى ب'),
         (${RESOURCE_ID}, 3, 1, 3, 1, 4, 2, 1, 'WORD C', 'معنى ج'),
         (${RESOURCE_ID}, 4, 2, 1, 2, 2, 2, 3, 'WORD D', 'معنى د')`,
    );
  });

  it('reports the pack as not installed when no word_meanings resource is installed', () => {
    expect(loadWordMeanings(db, 1)).toEqual({ installed: false, entries: [], spans: [] });
  });

  it('lists the entries of an ayah in ordinal order, with the entries that end there kept for the highlight', () => {
    install(db, 'word_meanings', RESOURCE_ID);

    const ayahOne = loadWordMeanings(db, 1);
    expect(ayahOne.installed).toBe(true);
    expect(ayahOne.entries.map((entry) => entry.ordinal)).toEqual([1, 2, 3]);
    expect(ayahOne.entries[0]).toEqual({
      word: 'WORD A',
      meaning: 'معنى أ',
      verseId: 1,
      ordinal: 1,
      firstVerseId: 1,
      firstPosition: 2,
      lastVerseId: 1,
      lastPosition: 2,
    });

    const ayahTwo = loadWordMeanings(db, 2);
    expect(ayahTwo.entries.map((entry) => entry.word)).toEqual(['WORD D']);
    expect(ayahTwo.spans.map((entry) => entry.word)).toEqual(['WORD C', 'WORD D']);
  });

  it('returns no entries for an ayah without any', () => {
    expect(loadWordMeanings(db, 3)).toEqual({ installed: true, entries: [], spans: [] });
  });

  it('highlights the positions an entry covers in its own ayah', () => {
    const { spans } = loadWordMeanings(db, 1);

    // Ayah 1 has four words: entry 1 covers 2, entry 2 covers 3–4, entry 3 starts at 4 and runs into ayah 2.
    expect([...highlightedPositions(spans, 1, 4)].sort((a, b) => a - b)).toEqual([2, 3, 4]);
  });

  it('highlights the last words of a two-ayah entry in the ayah it ends in', () => {
    const { spans } = loadWordMeanings(db, 2);

    // Ayah 2 has three words: entry 3 ends at word 1, entry 4 covers 2–3.
    expect([...highlightedPositions(spans, 2, 3)].sort((a, b) => a - b)).toEqual([1, 2, 3]);
  });
});

describe('highlightedPositions', () => {
  const single = { firstVerseId: 5, firstPosition: 2, lastVerseId: 5, lastPosition: 3 };
  const crossing = { firstVerseId: 5, firstPosition: 4, lastVerseId: 6, lastPosition: 1 };

  it('covers the words of one ayah between its first and last position', () => {
    expect([...highlightedPositions([single], 5, 5)]).toEqual([2, 3]);
  });

  it('covers from the first word to the end of the first ayah, and from the start of the last ayah to its last word', () => {
    expect([...highlightedPositions([crossing], 5, 5)]).toEqual([4, 5]);
    expect([...highlightedPositions([crossing], 6, 3)]).toEqual([1]);
  });

  it('ignores entries outside the ayah and clips positions to the word count', () => {
    expect(highlightedPositions([single], 7, 4).size).toBe(0);
    expect([...highlightedPositions([{ firstVerseId: 5, firstPosition: 3, lastVerseId: 5, lastPosition: 9 }], 5, 4)]).toEqual([3, 4]);
  });

  it('returns an empty set when no entry covers the ayah', () => {
    expect(highlightedPositions([], 5, 4).size).toBe(0);
  });
});

describe('entryQuranWords', () => {
  const word = (verseId: number, position: number, text: string) => ({
    verseId,
    position,
    charType: 'word' as const,
    textUthmani: `u-${text}`,
    textImlaei: `i-${text}`,
  });
  const words = new Map([
    [10, [word(10, 1, 'a'), word(10, 2, 'b'), word(10, 3, 'c')]],
    [11, [word(11, 1, 'd'), word(11, 2, 'e')]],
  ]);

  it('joins the words of a range in one ayah with single spaces', () => {
    expect(entryQuranWords({ firstVerseId: 10, firstPosition: 2, lastVerseId: 10, lastPosition: 3 }, words)).toEqual({
      uthmani: 'u-b u-c',
      imlaei: 'i-b i-c',
    });
  });

  it('runs into the next ayah for a range that crosses ayahs', () => {
    expect(entryQuranWords({ firstVerseId: 10, firstPosition: 3, lastVerseId: 11, lastPosition: 1 }, words)?.uthmani).toBe('u-c u-d');
  });

  it('returns null when a word of the range is missing', () => {
    expect(entryQuranWords({ firstVerseId: 10, firstPosition: 3, lastVerseId: 10, lastPosition: 4 }, words)).toBeNull();
    expect(entryQuranWords({ firstVerseId: 12, firstPosition: 1, lastVerseId: 12, lastPosition: 1 }, words)).toBeNull();
  });
});
