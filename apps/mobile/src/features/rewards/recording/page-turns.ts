import { openContentDb } from '@/core/db/content/open';
import { openUserDb } from '@/core/db/user/open';
import type { SqlExecutor } from '@/core/db/sql-executor';
import { getChapter } from '@/features/reader/data/chapters';
import { getVersesByPage } from '@/features/reader/data/verses';

import { localDateKey, markActivity, recordPageRead, type RewardsStore } from '../data/activity-repository';
import { METRICS } from '../data/metrics';
import { activityBuffer, type ActivityBuffer } from './buffer';
import { defaultMonotonic, readingTime } from './reading-time';

const LAST_PAGE = 604;
const KAHF_SURAH = 18;
const FRIDAY = 5;

/**
 * The pages a move from `previous` to `next` left. Pages need not be sequential: leaving a page for any other page (next,
 * previous or a jump) finishes it. A page flown past and never on top is never reported, so it finishes nothing.
 */
export function pageTurned(previous: number | null, next: number): number[] {
  return previous !== null && next !== previous ? [previous] : [];
}

/** The content facts the page counts need. */
export type ContentLookup = {
  /** Ayahs that start on the page. */
  ayahsStartingOn(page: number): number;
  /** The first and last page of a surah, or undefined for an unknown surah. */
  surahPages(surah: number): { start: number; end: number } | undefined;
};

export function contentLookup(db: SqlExecutor): ContentLookup {
  return {
    ayahsStartingOn: (page) => getVersesByPage(db, page).length,
    surahPages: (surah) => {
      const chapter = getChapter(db, surah);
      return chapter === undefined ? undefined : { start: chapter.pageStart, end: chapter.pageEnd };
    },
  };
}

/** A page counts only after this long on screen in one stay (developer, 23 Dec 2026): scrolling through counts nothing. */
export const MIN_PAGE_MS = 10_000;

export type PageTurnOptions = {
  buffer: ActivityBuffer;
  content: () => ContentLookup;
  /** `store` carries the time the page was read, which is earlier than the time it is written. */
  onPageCounted?: (page: number, store: RewardsStore) => void;
  /** A monotonic clock (ms), so a change of the device clock never adds time to a page. */
  clock?: () => number;
  /** A page change or a scroll start: the reading-time tracker counts it as a sign of life. */
  onSignOfLife?: () => void;
};

/**
 * Follows the page of the open reader. A page counts when the person leaves it after at least `MIN_PAGE_MS` on it. That time
 * runs only while the reader is on screen: it stops under a sheet, with the phone locked, or in another app. Only the person's own scrolling counts:
 * the reader's positioning (opening on a saved ayah, a re-anchor, a programmatic scroll) only sets the page, and so does a
 * recitation that moves the reader, a mode change or a window change (the caller forgets the page then).
 */
export class PageTurnTracker {
  private previous: number | null = null;
  private onScreen = true;
  /** When the current stretch on the page started, and the time of the stretches before it. */
  private stayStart: number;
  private stayBefore = 0;
  private personScrolling = false;
  private readonly options: PageTurnOptions;

  constructor(options: PageTurnOptions) {
    this.options = options;
    this.stayStart = this.clock();
  }

  /** The reader came on screen or left it (a sheet, a lock, another app): the time on the page stops and goes on. */
  setOnScreen(value: boolean): void {
    if (this.onScreen === value) {
      return;
    }
    const now = this.clock();
    if (this.onScreen) {
      this.stayBefore += now - this.stayStart;
    }
    this.stayStart = now;
    this.onScreen = value;
  }

  /**
   * The person started a scroll (a drag), so the pages they now leave count. `page` is the page on screen as the scroll
   * starts: the Mushaf lists report a page only when a scroll ends, so the page the reader opened on is known from here.
   */
  notePersonScroll(page?: number): void {
    this.personScrolling = true;
    this.options.onSignOfLife?.();
    if (this.previous === null && page !== undefined) {
      // The time on it runs since the reader opened, or since the page was forgotten.
      this.previous = page;
    }
  }

  /** The reader shows `page`: the page on top, or the one a verse is on. */
  reportPage(page: number): void {
    if (page === this.previous) {
      return;
    }
    this.options.onSignOfLife?.();
    const finished = this.personScrolling && this.stayedLongEnough() ? pageTurned(this.previous, page) : [];
    this.previous = page;
    this.restartStay();
    for (const finishedPage of finished) {
      this.finish(finishedPage);
    }
  }

  /**
   * The reader closes: page 604 is finished when the person read it (scrolled onto it, and stayed); then the page is forgotten.
   */
  leaveReader(): void {
    if (this.previous === LAST_PAGE && this.personScrolling && this.stayedLongEnough()) {
      this.finish(LAST_PAGE);
    }
    this.forgetPreviousPage();
  }

  /** A mode change, a recitation that moves the reader, or a window change: the next page only sets the previous page. */
  forgetPreviousPage(): void {
    this.previous = null;
    this.personScrolling = false;
    this.restartStay();
  }

  private clock(): number {
    return (this.options.clock ?? defaultMonotonic)();
  }

  private restartStay(): void {
    this.stayBefore = 0;
    this.stayStart = this.clock();
  }

  private stayedLongEnough(): boolean {
    return this.stayBefore + (this.onScreen ? this.clock() - this.stayStart : 0) >= MIN_PAGE_MS;
  }

  private finish(page: number): void {
    this.options.buffer.defer((store) => this.countPage(page, store));
  }

  /**
   * Counts a finished page. Returns whether the page counted (it did not count already today). Everything that can fail
   * before the page is written throws, so the buffer retries it cleanly; the hook and the al-Kahf check after the page
   * log their own failures, so a page is never retried or stopped by them.
   */
  private countPage(page: number, store: RewardsStore): boolean {
    const ayahs = this.options.content().ayahsStartingOn(page);
    if (!recordPageRead(page, store, ayahs)) {
      return false;
    }
    try {
      this.options.onPageCounted?.(page, store);
    } catch (error) {
      console.warn('Page counted hook failed.', error);
    }
    try {
      this.countKahfFriday(store, store.now?.() ?? Date.now());
    } catch (error) {
      console.warn('Al-Kahf check failed.', error);
    }
    return true;
  }

  /** Al-Kahf read in full on a Friday: every page of its range was read that day. */
  private countKahfFriday(store: RewardsStore, now: number): void {
    if (new Date(now).getDay() !== FRIDAY) {
      return;
    }
    const range = this.options.content().surahPages(KAHF_SURAH);
    if (range === undefined) {
      return;
    }
    const db = store.db ?? openUserDb().executor;
    const row = db.get<{ count: number }>(
      'SELECT COUNT(*) AS count FROM read_pages WHERE page >= ? AND page <= ? AND last_read_date = ?',
      [range.start, range.end, localDateKey(now)],
    );
    if (row !== undefined && row.count === range.end - range.start + 1) {
      markActivity(METRICS.kahfFriday, store);
    }
  }
}

let pageCountedHook: (page: number, store: RewardsStore) => void = () => undefined;

/** The streak credit hooks in here: it runs after a page counts. */
export function setPageCountedHook(hook: (page: number, store: RewardsStore) => void): void {
  pageCountedHook = hook;
}

const tracker = new PageTurnTracker({
  buffer: activityBuffer,
  content: () => contentLookup(openContentDb().executor),
  onPageCounted: (page, store) => pageCountedHook(page, store),
  onSignOfLife: () => readingTime.signOfLife(),
});

tracker.setOnScreen(false);
readingTime.setScreenListener((onScreen) => tracker.setOnScreen(onScreen));

export function reportPage(page: number): void {
  tracker.reportPage(page);
}

export function notePersonScroll(page?: number): void {
  tracker.notePersonScroll(page);
}

export function leaveReader(): void {
  tracker.leaveReader();
}

export function forgetPreviousPage(): void {
  tracker.forgetPreviousPage();
}
