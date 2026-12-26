import type { GuideTab } from './steps';

/** A quoted verse's place: surah, first and last ayah, first and last word. The words are null for whole verses. */
export type BookVersePlace = [surah: number, from: number, to: number, wordFrom: number | null, wordTo: number | null];

/** A piece of a paragraph: the booklet's own words, or a verse drawn from the app's mushaf text, never copied (ADR 0158). */
export type BookRun = string | { q: BookVersePlace };

/** `s` is a small heading inside a chapter, `p` a paragraph. */
export type BookBlock = { k: 'p' | 's'; t: BookRun[] };

export type BookChapter = {
  /** The heading's lines, as printed («فصل», then its subject). Empty when the booklet opens without one. */
  title: string[];
  blocks: BookBlock[];
  /** The chapter's footnotes, as the first and last number (from 1). First > last when it has none. */
  notes: [first: number, last: number];
};

export type BookText = { chapters: BookChapter[]; notes: BookRun[][] };

export type BookAuthor = 'ibnBaz' | 'ibnUthaymeen' | 'presidency' | 'guidance';

/**
 * A booklet of رسالة الحرمين (ADR 0158). One with `load` is read as text, copied letter for letter; one with `pages` is
 * published only as a PDF, so its pages are shown as pictures.
 */
export type WorshipBook = {
  id: string;
  title: string;
  author: BookAuthor;
  guides: readonly GuideTab[];
  /** The booklet's page on the Presidency's site. */
  page: string;
  /** The original PDF. */
  pdf: string;
  cover: number;
  pages?: number;
  load?: () => BookText;
};
