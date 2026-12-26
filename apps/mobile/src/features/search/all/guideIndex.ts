import { GUIDE_STEPS } from '@/features/prayer-guide/data/steps';
import { WORSHIP_BOOKS } from '@/features/worship-guide/data/books';
import type { BookRun, BookText, WorshipBook } from '@/features/worship-guide/data/bookModel';
import { questionDestination } from '@/features/worship-guide/data/guides';
import { worshipBookRoute } from '@/features/worship-guide/data/navigation';
import { QUESTION_TEXTS, type QuestionId } from '@/features/worship-guide/data/questionTexts';
import { SOURCE_QUOTES } from '@/features/worship-guide/data/sourceTexts';
import { WORSHIP_STEPS, type GuideTab } from '@/features/worship-guide/data/steps';
import { WORSHIP_TOPICS } from '@/features/worship-guide/data/topics';

import { normalizeWithMap, type NormalizedText } from './normalizedText';

/** Work in one slice before the build yields to the UI thread (ADR 0159 §3). */
export const GUIDE_SLICE_CHARS = 5_000;
/** A chapter longer than this is indexed in pieces, so no one job holds the thread for long. */
export const GUIDE_PIECE_CHARS = 3_000;

const GUIDE_ORDER: readonly GuideTab[] = ['hajj', 'umrah', 'siyam'];

export type GuideEntryKind = 'step' | 'question' | 'topicBook' | 'chapter' | 'book' | 'prayerStep';

/** One searchable place in the guides and booklets. `href` opens the exact place (ADR 0159 §6). */
export type GuideEntry = {
  kind: GuideEntryKind;
  title: string;
  subtitle: string;
  /** The searchable text, as written in the source. Empty for a title-only entry. */
  text: string;
  href: string;
};

/** An entry with its title and text prepared for matching (once per app run and per language). */
export type IndexedGuideEntry = GuideEntry & {
  titleForm: NormalizedText;
  textForm: NormalizedText;
};

export type GuideIndex = { entries: IndexedGuideEntry[] };

/** Translates an i18n key to the current language's text. */
export type Translate = (key: string) => string;

/** One unit of work; returns the characters it handled, which the runner counts against the slice. */
type Job = () => number;

const CATALOGUE: readonly WorshipBook[] = WORSHIP_BOOKS;
const TEXT_BOOKS: readonly WorshipBook[] = CATALOGUE.filter((book) => book.load !== undefined);

function passagesText(passages: readonly { arabic: string }[]): string {
  return passages.map((passage) => passage.arabic).join(' ');
}

/** The string runs of a block. A quoted verse is not searched here, and «﴿…﴾» marks its place, so a snippet never hides the gap. */
function blockText(runs: readonly BookRun[]): string {
  return runs.map((run) => (typeof run === 'string' ? run : '﴿…﴾')).join('');
}

/** One piece of a chapter: its heading's lines and its text, as indexed. */
export type ChapterPiece = { chapter: number; titleLines: readonly string[]; text: string };

/**
 * The text of each chapter, cut into pieces of about `maxChars` at block boundaries. A piece is what one job indexes.
 */
export function chapterPieces(book: BookText, maxChars = GUIDE_PIECE_CHARS): ChapterPiece[] {
  const pieces: ChapterPiece[] = [];
  book.chapters.forEach((chapter, index) => {
    let current = '';
    for (const block of chapter.blocks) {
      const text = blockText(block.t);
      if (text.length === 0) {
        continue;
      }
      if (current.length > 0 && current.length + text.length + 1 > maxChars) {
        pieces.push({ chapter: index, titleLines: chapter.title, text: current });
        current = '';
      }
      current = current.length === 0 ? text : `${current} ${text}`;
    }
    if (current.length > 0) {
      pieces.push({ chapter: index, titleLines: chapter.title, text: current });
    }
  });
  return pieces;
}

/**
 * The jobs that build the index, in the order the entries appear. Each job adds at most one entry (or loads one booklet),
 * so the runner can yield between them. A booklet's loading job reports a full slice, so its JSON is read alone.
 */
export function* guideJobs(t: Translate, out: IndexedGuideEntry[]): Generator<Job> {
  const add = (entry: GuideEntry): number => {
    out.push({
      ...entry,
      titleForm: normalizeWithMap(entry.title),
      textForm: normalizeWithMap(entry.text),
    });
    return entry.title.length + entry.text.length;
  };

  const seenSteps = new Set<string>();
  for (const tab of GUIDE_ORDER) {
    for (const step of WORSHIP_STEPS[tab]) {
      const text = passagesText(SOURCE_QUOTES[step.quote].passages);
      if (seenSteps.has(text)) {
        continue;
      }
      seenSteps.add(text);
      yield () =>
        add({
          kind: 'step',
          title: t(`worshipGuide.${tab}.steps.${step.id}.title`),
          subtitle: t(`worshipGuide.titles.${tab}`),
          text,
          href: `/worship-guide/${tab}?step=${step.id}`,
        });
    }
  }

  const seenTopics = new Set<string>();
  for (const tab of GUIDE_ORDER) {
    for (const topic of WORSHIP_TOPICS[tab]) {
      const first = topic.questions[0];
      const title = t(`worshipGuide.topics.${topic.id}`);
      if (first === undefined || seenTopics.has(title)) {
        continue;
      }
      seenTopics.add(title);
      yield () =>
        add({
          kind: 'topicBook',
          title,
          subtitle: t(`worshipGuide.titles.${tab}`),
          text: '',
          href: `/worship-guide/${tab}?question=${first}`,
        });
    }
  }

  for (const id of Object.keys(QUESTION_TEXTS) as QuestionId[]) {
    const tab = GUIDE_ORDER.find((guide) => questionDestination(guide, id) !== null);
    if (tab === undefined) {
      continue;
    }
    yield () =>
      add({
        kind: 'question',
        title: t(`worshipGuide.questions.${id}`),
        subtitle: t(`worshipGuide.titles.${tab}`),
        text: passagesText(QUESTION_TEXTS[id].passages),
        href: `/worship-guide/${tab}?question=${id}`,
      });
  }

  for (const book of CATALOGUE) {
    yield () =>
      add({
        kind: 'book',
        title: t(`worshipGuide.books.titles.${book.id}`),
        subtitle: t(`worshipGuide.books.${book.load === undefined ? 'kindPages' : 'kindText'}`),
        text: t(`worshipGuide.books.authors.${book.author}`),
        href: worshipBookRoute(book.id),
      });
  }

  for (const book of TEXT_BOOKS) {
    // The loading job is a slice of its own: the booklet's JSON is read there, and nothing else runs in it.
    const plan: { pieces: ChapterPiece[] } = { pieces: [] };
    yield () => {
      plan.pieces = chapterPieces(book.load?.() ?? { chapters: [], notes: [] });
      return GUIDE_SLICE_CHARS;
    };
    // Read after the loading job has run, so the plan is filled by now.
    for (const piece of plan.pieces) {
      yield () =>
        add({
          kind: 'chapter',
          title: pieceTitle(book, piece, t),
          subtitle: t(`worshipGuide.books.titles.${book.id}`),
          text: piece.text,
          href: worshipBookRoute(book.id, piece.chapter),
        });
    }
  }

  for (const part of ['wudu', 'salah', 'nafl'] as const) {
    for (const step of GUIDE_STEPS[part]) {
      yield () =>
        add({
          kind: 'prayerStep',
          title: t(`prayerGuide.steps.${step.id}.title`),
          subtitle: t('menu.prayerGuide.title'),
          text: '',
          href: `/prayer-guide?part=${part}&step=${step.id}`,
        });
    }
  }
}

/** A chapter's heading, or the booklet's title when the chapter opens without one. */
function pieceTitle(book: WorshipBook, piece: ChapterPiece, t: Translate): string {
  const title = piece.titleLines.join(' ').trim();
  return title.length > 0 ? title : t(`worshipGuide.books.titles.${book.id}`);
}

/**
 * Builds the index in slices of at most `GUIDE_SLICE_CHARS` characters, yielding to the UI thread between them. Resolves
 * with the whole index.
 */
export async function buildGuideIndex(
  t: Translate,
  { sliceChars = GUIDE_SLICE_CHARS, yieldTurn = defaultYield }: { sliceChars?: number; yieldTurn?: () => Promise<void> } = {},
): Promise<GuideIndex> {
  const entries: IndexedGuideEntry[] = [];
  let spent = 0;
  for (const job of guideJobs(t, entries)) {
    spent += job();
    if (spent >= sliceChars) {
      spent = 0;
      await yieldTurn();
    }
  }
  return { entries };
}

function defaultYield(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

const indexes = new Map<string, Promise<GuideIndex>>();

/**
 * The guide index for a language, built once per app run (ADR 0159 §3). The first call starts the build; later calls get
 * the same promise. A failed build is forgotten, so the next call tries again.
 */
export function ensureGuideIndex(locale: string, t: Translate): Promise<GuideIndex> {
  let pending = indexes.get(locale);
  if (pending === undefined) {
    pending = buildGuideIndex(t).catch((error: unknown) => {
      indexes.delete(locale);
      throw error;
    });
    indexes.set(locale, pending);
  }
  return pending;
}

/** Forgets the built indexes (tests; a language change starts its own). */
export function resetGuideIndexes(): void {
  indexes.clear();
}
