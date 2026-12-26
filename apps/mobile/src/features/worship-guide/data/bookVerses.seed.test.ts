import { normalizeForSearch } from '@/core/text/normalizeForSearch';
import { getWords } from '@/features/reader/data/words';
import type { SqlExecutor } from '@/core/db/sql-executor';

import { openReaderTestContent } from '../../../../jest/reader-test-db';

import type { BookRun, BookVersePlace, WorshipBook } from './bookModel';
import { WORSHIP_BOOKS } from './books';
import { bookVerseKey, resolveBookVerses } from './bookVerses';

// The booklets' quoted verses, resolved against the app's real mushaf text (ADR 0158): no mock, no fixture.
const BOOKS: readonly WorshipBook[] = WORSHIP_BOOKS;
const texts = BOOKS.flatMap((book) => (book.load === undefined ? [] : [book.load()]));
const blocks = texts.flatMap((text) => text.chapters.flatMap((chapter) => chapter.blocks));
const notes = texts.flatMap((text) => text.notes);
const places = [...blocks.map((block) => block.t), ...notes]
  .flat()
  .flatMap((run: BookRun): BookVersePlace[] => (typeof run === 'string' ? [] : [run.q]));

let db: SqlExecutor;

beforeAll(async () => {
  db = (await openReaderTestContent()).executor;
});

describe('the booklets’ quoted verses', () => {
  it('all resolve, and hold exactly the words their place names', () => {
    const resolved = resolveBookVerses(db, blocks, notes);
    expect(places.length).toBeGreaterThan(50);

    for (const place of places) {
      const [surah, from, to, wordFrom, wordTo] = place;
      const words: string[] = [];
      for (let ayah = from; ayah <= to; ayah += 1) {
        const id = db.get<{ id: number }>('SELECT id FROM verses WHERE verse_key = ?', [`${surah}:${ayah}`])?.id ?? 0;
        const all = getWords(db, id).filter((word) => word.charType === 'word');
        words.push(
          ...all
            .filter((word) => (ayah !== from || word.position >= (wordFrom ?? 1)) && (ayah !== to || word.position <= (wordTo ?? all.length)))
            .map((word) => word.textUthmani),
        );
      }
      expect(words.length).toBeGreaterThan(0);
      expect(letters(resolved.get(bookVerseKey(place)) ?? '')).toBe(letters(words.join('')));
    }
  });

  it('cuts Aal Imran 97 where the booklet does', () => {
    const place = places.find(([surah, from, , wordFrom]) => surah === 3 && from === 97 && wordFrom !== null) as BookVersePlace;
    const text = resolveBookVerses(db, blocks, notes).get(bookVerseKey(place)) ?? '';
    expect(normalizeForSearch(text).startsWith('ولله على الناس'.replace('ى', 'ي'))).toBe(true);
  });
});

function letters(text: string): string {
  return normalizeForSearch(text).replace(/\s/gu, '');
}
