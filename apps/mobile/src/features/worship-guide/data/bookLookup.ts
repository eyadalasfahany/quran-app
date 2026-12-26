import { WORSHIP_BOOKS } from './books';
import type { BookChapter, WorshipBook } from './bookModel';
import type { GuideTab } from './steps';

/** The booklet a value names (a route param or a stored id), or null for anything that is not one of ours. */
const CATALOGUE: readonly WorshipBook[] = WORSHIP_BOOKS;

export function parseWorshipBook(value: unknown): WorshipBook | null {
  if (typeof value !== 'string') {
    return null;
  }
  return CATALOGUE.find((book) => book.id === value) ?? null;
}

/** The booklets of one guide, in the catalogue's order. Siyam has none. */
export function booksOf(guide: GuideTab): readonly WorshipBook[] {
  return CATALOGUE.filter((book) => (book.guides as readonly GuideTab[]).includes(guide));
}

/** The chapters of a text booklet, in order. A booklet of pictures has none. */
export function bookChapters(book: WorshipBook): readonly BookChapter[] {
  return book.load === undefined ? [] : book.load().chapters;
}

/** The chapter a route param names (`/worship-guide/book/[book]/[chapter]`, counted from 0), or null when it is not one of the book's. */
export function parseChapterIndex(value: string | string[] | undefined, count: number): number | null {
  const candidate = Array.isArray(value) ? value[0] : value;
  if (candidate === undefined || !/^\d+$/.test(candidate)) {
    return null;
  }
  const index = Number(candidate);
  return index < count ? index : null;
}
