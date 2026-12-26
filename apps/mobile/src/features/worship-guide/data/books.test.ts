import { join } from 'node:path';

import ar from '@/core/i18n/locales/ar.json';
import en from '@/core/i18n/locales/en.json';
import { openNodeSqlite } from '../../../../jest/node-sqlite-executor';

import type { BookBlock, BookRun, BookText, WorshipBook } from './bookModel';
import { bookVerseKey, resolveBookVerses } from './bookVerses';
import { booksOf } from './bookLookup';
import { WORSHIP_BOOKS } from './books';
import { WORSHIP_GUIDES } from './guides';

type Titles = Record<string, string>;
const localeBooks = (locale: { worshipGuide: { books: { titles: Titles; authors: Titles } } }) => locale.worshipGuide.books;

const CATALOGUE: readonly WorshipBook[] = WORSHIP_BOOKS;
const textBooks = CATALOGUE.filter((book): book is WorshipBook & { load: () => BookText } => book.load !== undefined);
const runsOf = (blocks: readonly BookBlock[]): BookRun[] => blocks.flatMap((block) => block.t);

describe('worship booklets (ADR 0158)', () => {
  it('gives every booklet a title and an author in both locales', () => {
    for (const locale of [ar, en]) {
      const books = localeBooks(locale);
      for (const book of CATALOGUE) {
        expect(books.titles[book.id]?.trim().length).toBeGreaterThan(0);
        expect(books.authors[book.author]?.trim().length).toBeGreaterThan(0);
      }
    }
  });

  it('has books for hajj and umrah, and none for siyam', () => {
    expect(booksOf('hajj').length).toBeGreaterThan(0);
    expect(booksOf('umrah').length).toBeGreaterThan(0);
    expect(booksOf('siyam')).toEqual([]);
  });

  it('keeps every booklet in one of the three guides', () => {
    for (const book of CATALOGUE) {
      for (const guide of book.guides) {
        expect(WORSHIP_GUIDES).toContain(guide);
      }
    }
  });

  it('has text for every text booklet, with chapters', () => {
    expect(textBooks.length).toBeGreaterThan(0);
    for (const book of textBooks) {
      const text = book.load();
      expect(text.chapters.length).toBeGreaterThan(0);
      for (const chapter of text.chapters) {
        expect(chapter.blocks.length).toBeGreaterThan(0);
      }
    }
  });

  it('lists every page of a pages booklet as a count', () => {
    for (const book of CATALOGUE.filter((item) => item.load === undefined)) {
      expect(book.pages).toBeGreaterThan(0);
    }
  });

  it('orders the footnote ranges and covers every footnote exactly once', () => {
    for (const book of textBooks) {
      const text = book.load();
      const covered: number[] = [];
      let last = 0;
      for (const chapter of text.chapters) {
        const [first, end] = chapter.notes;
        if (first > end) {
          continue; // A chapter with no footnotes.
        }
        expect(first).toBe(last + 1);
        expect(end).toBeGreaterThanOrEqual(first);
        for (let n = first; n <= end; n += 1) {
          covered.push(n);
        }
        last = end;
      }
      expect(covered).toEqual(text.notes.map((_, index) => index + 1));
    }
  });

  it('keeps every text run with characters, free of ornament marks and private-use characters', () => {
    for (const book of textBooks) {
      const text = book.load();
      const strings: string[] = [
        ...text.chapters.flatMap((chapter) => runsOf(chapter.blocks)),
        ...text.notes.flat(),
      ].filter((run): run is string => typeof run === 'string');
      for (const run of strings) {
        expect(run.trim().length).toBeGreaterThan(0);
        expect(run).not.toMatch(/[﴿﴾]/u);
        expect(run).not.toMatch(/[\uE000-\uF8FF]/u);
      }
    }
  });

  it('resolves every quoted verse against the bundled Tanzil seed', () => {
    const { database, executor } = openNodeSqlite(join(process.cwd(), 'assets/db/tanzil-seed.db'));
    try {
      for (const book of textBooks) {
        const text = book.load();
        const resolved = resolveBookVerses(executor, text.chapters.flatMap((chapter) => chapter.blocks), text.notes);
        const places = new Set<string>();
        for (const run of [...text.chapters.flatMap((chapter) => runsOf(chapter.blocks)), ...text.notes.flat()]) {
          if (typeof run !== 'string') {
            places.add(bookVerseKey(run.q));
          }
        }
        for (const key of places) {
          expect(resolved.get(key)?.length ?? 0).toBeGreaterThan(0);
        }
      }
    } finally {
      database.close();
    }
  });
});
