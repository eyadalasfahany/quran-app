import ar from '@/core/i18n/locales/ar.json';
import { WORSHIP_BOOKS } from '@/features/worship-guide/data/books';
import type { BookText } from '@/features/worship-guide/data/bookModel';
import { questionDestination } from '@/features/worship-guide/data/guides';
import { QUESTION_TEXTS } from '@/features/worship-guide/data/questionTexts';

import {
  buildGuideIndex,
  chapterPieces,
  ensureGuideIndex,
  GUIDE_PIECE_CHARS,
  guideJobs,
  resetGuideIndexes,

  type IndexedGuideEntry,
} from './guideIndex';

/** The Arabic catalogue, by dotted key. A key that is missing comes back as itself. */
const t = (key: string): string => {
  const value = key.split('.').reduce<unknown>((node, part) => (typeof node === 'object' && node !== null ? (node as Record<string, unknown>)[part] : undefined), ar);
  return typeof value === 'string' ? value : key;
};

async function indexOf(): Promise<IndexedGuideEntry[]> {
  return (await buildGuideIndex(t)).entries;
}

describe('guide index (ADR 0159 §3)', () => {
  it('indexes the steps, the questions, the topics, the booklets, the chapters and the prayer steps', async () => {
    const entries = await indexOf();
    const kinds = new Set(entries.map((entry) => entry.kind));
    expect(kinds).toEqual(new Set(['step', 'question', 'topicBook', 'book', 'chapter', 'prayerStep']));
    expect(entries.filter((entry) => entry.kind === 'book')).toHaveLength(WORSHIP_BOOKS.length);
    expect(entries.filter((entry) => entry.kind === 'question').length).toBe(Object.keys(QUESTION_TEXTS).length);
  });

  it('gives every entry a title in the language, never a key', async () => {
    const entries = await indexOf();
    for (const entry of entries) {
      expect(entry.title.length).toBeGreaterThan(0);
      expect(entry.title).not.toMatch(/^(worshipGuide|prayerGuide|menu)\./);
    }
  });

  it('opens each question in the first guide that lists it', async () => {
    const entries = await indexOf();
    const questions = entries.filter((entry) => entry.kind === 'question');
    for (const entry of questions) {
      const id = entry.href.split('question=')[1] as keyof typeof QUESTION_TEXTS;
      const guide = entry.href.split('/')[2]?.split('?')[0] as 'hajj' | 'umrah' | 'siyam';
      expect(questionDestination(guide, id)).not.toBeNull();
    }
  });

  it('gives each href a route the app has: a guide, a booklet, or a prayer-guide part', async () => {
    const entries = await indexOf();
    for (const entry of entries) {
      expect(entry.href).toMatch(/^\/(worship-guide\/(hajj|umrah|siyam|book\/[A-Za-z]+)|prayer-guide\?part=(wudu|salah|nafl))/);
    }
  });

  it('copies the text of a chapter from its string runs only, never a verse', async () => {
    const entries = await indexOf();
    const chapter = entries.find((entry) => entry.kind === 'chapter');
    expect(chapter).toBeDefined();
    expect(chapter?.text).not.toContain('{');
  });

  it('reports each slice to the caller, and yields between slices', async () => {
    const yields: number[] = [];
    let turns = 0;
    await buildGuideIndex(t, {
      sliceChars: 5_000,
      yieldTurn: async () => {
        turns += 1;
        yields.push(turns);
      },
    });
    expect(turns).toBeGreaterThan(1);
  });

  it('builds one index per language, once', async () => {
    resetGuideIndexes();
    const first = ensureGuideIndex('ar', t);
    expect(ensureGuideIndex('ar', t)).toBe(first);
    const english = ensureGuideIndex('en', t);
    expect(english).not.toBe(first);
    await Promise.all([first, english]);
    resetGuideIndexes();
  });

  it('indexes each step text once, even where two steps quote the same passage', async () => {
    const entries = await indexOf();
    const stepTexts = entries.filter((entry) => entry.kind === 'step').map((entry) => entry.text);
    expect(new Set(stepTexts).size).toBe(stepTexts.length);
  });

  it('plans one job per entry, so no job is larger than its own text', () => {
    const out: IndexedGuideEntry[] = [];
    const jobs = [...guideJobs(t, out)];
    expect(jobs.length).toBeGreaterThan(out.length / 2);
  });
});

describe('chapterPieces', () => {
  const block = (text: string) => ({ k: 'p' as const, t: [text] });
  const chapter = (title: string[], texts: string[]) => ({ title, blocks: texts.map(block), notes: [1, 0] as [number, number] });

  it('keeps a short chapter in one piece, with its heading lines', () => {
    const book = { chapters: [chapter(['فصل'], ['أولى', 'ثانية'])], notes: [] } as BookText;
    expect(chapterPieces(book)).toEqual([{ chapter: 0, titleLines: ['فصل'], text: 'أولى ثانية' }]);
  });

  it('cuts a long chapter at block boundaries, no piece over the limit plus one block', () => {
    const long = 'ا'.repeat(400);
    const book = { chapters: [chapter(['باب'], Array.from({ length: 40 }, () => long))], notes: [] } as BookText;
    const pieces = chapterPieces(book, 2_000);
    expect(pieces.length).toBeGreaterThan(5);
    for (const piece of pieces) {
      expect(piece.text.length).toBeLessThanOrEqual(2_000);
    }
    expect(pieces.map((piece) => piece.text).join(' ').replace(/ /g, '')).toBe(long.repeat(40));
  });

  it('uses the default piece size for the real booklets', () => {
    expect(GUIDE_PIECE_CHARS).toBe(3_000);
  });
});

