import type { DatabaseSync } from 'node:sqlite';

import type { SqlExecutor } from '@/core/db/sql-executor';

import { openAzkarUserDb } from '../../../../jest/azkar-test-db';
import { METRICS } from '../data/metrics';
import { ActivityBuffer, FLUSH_DELAY_MS } from './buffer';
import { type ContentLookup, MIN_PAGE_MS, PageTurnTracker, pageTurned } from './page-turns';

// 1 Jan 2026 is a Thursday, so 2 Jan is a Friday; 8 Jan is a Thursday and 9 Jan a Friday.
const THURSDAY_NOON = new Date(2026, 0, 8, 12, 0).getTime();
const FRIDAY_NOON = new Date(2026, 0, 9, 12, 0).getTime();
const KAHF_FIRST = 293;
const KAHF_LAST = 297;

const content: ContentLookup = {
  ayahsStartingOn: (page) => (page === 5 ? 3 : 0),
  surahPages: (surah) => (surah === 18 ? { start: KAHF_FIRST, end: KAHF_LAST } : undefined),
};

describe('pageTurned', () => {
  it('finishes the page left for the next page', () => {
    expect(pageTurned(5, 6)).toEqual([5]);
  });

  it('finishes the page left for any other page: a jump, or going back', () => {
    expect(pageTurned(5, 200)).toEqual([5]);
    expect(pageTurned(200, 17)).toEqual([200]);
  });

  it('finishes nothing for the same page or with no previous page', () => {
    expect(pageTurned(6, 6)).toEqual([]);
    expect(pageTurned(null, 6)).toEqual([]);
  });
});

describe('PageTurnTracker', () => {
  let database: DatabaseSync;
  let executor: SqlExecutor;
  let now: number;
  let buffer: ActivityBuffer;
  let counted: number[];
  let tracker: PageTurnTracker;
  let lookup: ContentLookup;
  let shown: number;

  beforeEach(() => {
    jest.useFakeTimers();
    const opened = openAzkarUserDb();
    database = opened.database;
    executor = opened.executor;
    now = THURSDAY_NOON;
    buffer = new ActivityBuffer({ store: { db: executor }, clock: () => now });
    counted = [];
    lookup = content;
    shown = 0;
    tracker = new PageTurnTracker({
      // Every page is on screen for a minute unless a test says otherwise.
      clock: () => (shown += 60_000),
      buffer,
      content: () => lookup,
      onPageCounted: (page) => counted.push(page),
    });
  });

  afterEach(() => {
    buffer.drop();
    database.close();
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  function total(metric: string): number {
    const row = database.prepare('SELECT SUM(value) AS total FROM activity_days WHERE metric = ?').get(metric) as
      | { total: number | null }
      | undefined;
    return row?.total ?? 0;
  }

  function readPages(): number[] {
    return (database.prepare('SELECT page FROM read_pages ORDER BY page').all() as { page: number }[]).map((row) => row.page);
  }

  it('does not count a page until the buffer flushes, so the tap path does no database work', () => {
    tracker.notePersonScroll();
    tracker.reportPage(5);
    tracker.reportPage(6);
    expect(readPages()).toEqual([]);
    jest.advanceTimersByTime(FLUSH_DELAY_MS);
    expect(readPages()).toEqual([5]);
  });

  it('counts the page, its ayahs, and calls the hook', () => {
    tracker.notePersonScroll();
    tracker.reportPage(5);
    tracker.reportPage(6);
    buffer.flush();
    expect(total(METRICS.quranPages)).toBe(1);
    expect(total(METRICS.quranAyahs)).toBe(3);
    expect(counted).toEqual([5]);
  });

  it('counts nothing for the reader positioning itself: opening, re-anchoring, programmatic scrolls', () => {
    tracker.reportPage(1);
    tracker.reportPage(200);
    tracker.reportPage(17);
    buffer.flush();
    expect(readPages()).toEqual([]);
    expect(counted).toEqual([]);
  });

  it('counts a page left for a non-adjacent page, and a page left by going back', () => {
    tracker.notePersonScroll();
    tracker.reportPage(5);
    tracker.reportPage(200);
    tracker.reportPage(17);
    buffer.flush();
    expect(readPages()).toEqual([5, 200]);
  });

  it('does not count a page flown past and never on top', () => {
    tracker.notePersonScroll();
    tracker.reportPage(5);
    tracker.reportPage(7);
    buffer.flush();
    expect(readPages()).toEqual([5]);
  });

  it('does not count pages a fling passes over, and counts the one it started from', () => {
    let at = 0;
    tracker = new PageTurnTracker({ buffer, content: () => lookup, clock: () => at });
    tracker.reportPage(5);
    at = 30_000;
    tracker.notePersonScroll();
    tracker.reportPage(6);
    at += 100;
    tracker.reportPage(7);
    at += 100;
    tracker.reportPage(8);
    at += 20_000;
    tracker.reportPage(9);
    buffer.flush();
    expect(readPages()).toEqual([5, 8]);
  });

  describe('the 10 seconds on a page', () => {
    let at: number;

    beforeEach(() => {
      at = 0;
      tracker = new PageTurnTracker({ buffer, content: () => lookup, clock: () => at });
    });

    it('counts a page left at 10 seconds, and not one left just before', () => {
      expect(MIN_PAGE_MS).toBe(10_000);
      tracker.notePersonScroll();
      tracker.reportPage(5);
      at += MIN_PAGE_MS - 1;
      tracker.reportPage(6);
      at += MIN_PAGE_MS;
      tracker.reportPage(7);
      buffer.flush();
      expect(readPages()).toEqual([6]);
    });

    it('counts nothing for scrolling from the first page to the last', () => {
      tracker.notePersonScroll(1);
      for (let page = 2; page <= 604; page += 1) {
        at += 2_000;
        tracker.notePersonScroll(page - 1);
        tracker.reportPage(page);
      }
      at += 2_000;
      tracker.leaveReader();
      buffer.flush();
      expect(readPages()).toEqual([]);
    });

    it('holds for the page the reader opened on, timed from the opening', () => {
      at += 3_000;
      tracker.notePersonScroll(5);
      tracker.reportPage(6);
      tracker.leaveReader();
      at += MIN_PAGE_MS;
      tracker.notePersonScroll(9);
      tracker.reportPage(10);
      buffer.flush();
      expect(readPages()).toEqual([9]);
    });

    it('does not run while the reader is off screen, and goes on when it is back', () => {
      tracker.notePersonScroll();
      tracker.reportPage(5);
      at += 4_000;
      tracker.setOnScreen(false);
      at += 3_600_000;
      tracker.setOnScreen(true);
      at += 2_000;
      tracker.reportPage(6);
      at += 6_000;
      tracker.setOnScreen(false);
      at += 3_600_000;
      tracker.setOnScreen(true);
      at += 4_000;
      tracker.reportPage(7);
      buffer.flush();
      expect(readPages()).toEqual([6]);
    });

    it('starts again for a page the person comes back to', () => {
      tracker.notePersonScroll();
      for (const page of [5, 6, 5, 6]) {
        tracker.reportPage(page);
        at += 3_000;
      }
      buffer.flush();
      expect(readPages()).toEqual([]);
    });
  });

  it('gives the hook the time the page was read, not the time it was written', () => {
    const times: (number | undefined)[] = [];
    const readAt = now;
    tracker = new PageTurnTracker({
      buffer,
      content: () => lookup,
      clock: () => (shown += 60_000),
      onPageCounted: (_page, store) => times.push(store.now?.()),
    });
    tracker.notePersonScroll();
    tracker.reportPage(5);
    tracker.reportPage(6);
    now += 3_600_000;
    buffer.flush();
    expect(times).toEqual([readAt]);
  });

  it('counts each page once a day, however often it is left', () => {
    tracker.notePersonScroll();
    tracker.reportPage(5);
    tracker.reportPage(6);
    tracker.reportPage(5);
    tracker.reportPage(6);
    buffer.flush();
    expect(readPages()).toEqual([5, 6]);
    expect(total(METRICS.quranPages)).toBe(2);
    expect(counted).toEqual([5, 6]);
  });

  it('counts nothing when a recitation moves the reader: the forgotten page is not left', () => {
    tracker.notePersonScroll();
    tracker.reportPage(5);
    tracker.forgetPreviousPage();
    tracker.reportPage(6);
    buffer.flush();
    expect(readPages()).toEqual([]);
  });

  it('counts nothing on a mode change, until the person scrolls again', () => {
    tracker.notePersonScroll();
    tracker.reportPage(5);
    tracker.forgetPreviousPage();
    tracker.reportPage(6);
    tracker.reportPage(7);
    buffer.flush();
    expect(readPages()).toEqual([]);
  });

  it('counts page 604 when the person closes the reader on it', () => {
    tracker.notePersonScroll();
    tracker.reportPage(603);
    tracker.reportPage(604);
    tracker.leaveReader();
    buffer.flush();
    expect(readPages()).toEqual([603, 604]);
    tracker.leaveReader();
    buffer.flush();
    expect(readPages()).toEqual([603, 604]);
  });

  it('counts the page the reader opened on, which no list reports before the first scroll ends', () => {
    tracker.notePersonScroll(5);
    tracker.reportPage(6);
    tracker.notePersonScroll(5);
    tracker.reportPage(7);
    buffer.flush();
    expect(readPages()).toEqual([5, 6]);
  });

  it('counts the page on screen after a mode change once the person scrolls from it', () => {
    tracker.notePersonScroll(5);
    tracker.forgetPreviousPage();
    tracker.notePersonScroll(9);
    tracker.reportPage(10);
    buffer.flush();
    expect(readPages()).toEqual([9]);
  });

  it('does not count page 604 when the reader opened on it and the person did not scroll', () => {
    tracker.reportPage(604);
    tracker.leaveReader();
    buffer.flush();
    expect(readPages()).toEqual([]);
  });

  it('does not count the page on screen when the reader closes on another page', () => {
    tracker.notePersonScroll();
    tracker.reportPage(10);
    tracker.leaveReader();
    buffer.flush();
    expect(readPages()).toEqual([]);
  });

  it('writes a finished page to the day it was read, even when the flush is after midnight', () => {
    now = new Date(2026, 0, 8, 23, 59).getTime();
    tracker.notePersonScroll();
    tracker.reportPage(5);
    tracker.reportPage(6);
    now = new Date(2026, 0, 9, 0, 1).getTime();
    buffer.flush();
    const row = database.prepare('SELECT last_read_date AS day FROM read_pages WHERE page = 5').get() as { day: string };
    expect(row.day).toBe('2026-01-08');
  });

  it('keeps counting when the hook throws, and does not retry the page', () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    const hooked: number[] = [];
    tracker = new PageTurnTracker({
      // Every page is on screen for a minute unless a test says otherwise.
      clock: () => (shown += 60_000),
      buffer,
      content: () => lookup,
      onPageCounted: (page) => {
        hooked.push(page);
        throw new Error('streak failed');
      },
    });
    tracker.notePersonScroll();
    tracker.reportPage(5);
    tracker.reportPage(6);
    buffer.flush();
    jest.advanceTimersByTime(FLUSH_DELAY_MS * 2);
    buffer.flush();
    expect(readPages()).toEqual([5]);
    expect(total(METRICS.quranAyahs)).toBe(3);
    expect(hooked).toEqual([5]);
    expect(warn).toHaveBeenCalledWith('Page counted hook failed.', expect.any(Error));
  });

  it('retries a page whose count failed before it was written, and counts it once', () => {
    jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    let failures = 1;
    lookup = {
      ...content,
      ayahsStartingOn: (page) => {
        if (failures > 0) {
          failures -= 1;
          throw new Error('content unavailable');
        }
        return content.ayahsStartingOn(page);
      },
    };
    tracker.notePersonScroll();
    tracker.reportPage(5);
    tracker.reportPage(6);
    buffer.flush();
    expect(readPages()).toEqual([]);
    jest.advanceTimersByTime(FLUSH_DELAY_MS);
    buffer.flush();
    expect(readPages()).toEqual([5]);
    expect(total(METRICS.quranPages)).toBe(1);
    expect(total(METRICS.quranAyahs)).toBe(3);
    expect(counted).toEqual([5]);
  });

  describe('al-Kahf on a Friday', () => {
    function readRange(from: number, to: number): void {
      tracker.notePersonScroll();
      for (let page = from; page <= to + 1; page += 1) {
        tracker.reportPage(page);
      }
    }

    it('marks the Friday when every page of al-Kahf was read that day', () => {
      now = FRIDAY_NOON;
      readRange(KAHF_FIRST, KAHF_LAST);
      buffer.flush();
      expect(total(METRICS.kahfFriday)).toBe(1);
    });

    it('does not mark it on a Thursday, with the same pages read', () => {
      now = THURSDAY_NOON;
      readRange(KAHF_FIRST, KAHF_LAST);
      buffer.flush();
      expect(total(METRICS.kahfFriday)).toBe(0);
    });

    it('does not mark it when one page of the range is missing', () => {
      now = FRIDAY_NOON;
      readRange(KAHF_FIRST, KAHF_LAST - 1);
      buffer.flush();
      expect(total(METRICS.kahfFriday)).toBe(0);
    });

    it('does not mark it when the pages were read on an earlier day', () => {
      now = THURSDAY_NOON;
      readRange(KAHF_FIRST, KAHF_LAST);
      buffer.flush();
      now = FRIDAY_NOON;
      readRange(KAHF_LAST + 4, KAHF_LAST + 5);
      buffer.flush();
      expect(total(METRICS.kahfFriday)).toBe(0);
    });

    it('still marks it when the hook throws', () => {
      jest.spyOn(console, 'warn').mockImplementation(() => undefined);
      tracker = new PageTurnTracker({
      // Every page is on screen for a minute unless a test says otherwise.
      clock: () => (shown += 60_000),
        buffer,
        content: () => lookup,
        onPageCounted: () => {
          throw new Error('streak failed');
        },
      });
      now = FRIDAY_NOON;
      readRange(KAHF_FIRST, KAHF_LAST);
      buffer.flush();
      expect(total(METRICS.kahfFriday)).toBe(1);
    });
  });
});

describe('PageTurnTracker sign of life', () => {
  it('reports a sign of life on a page change and on a scroll start, but not on the same page again', () => {
    const database = openAzkarUserDb();
    const onSignOfLife = jest.fn();
    const tracker = new PageTurnTracker({
      buffer: new ActivityBuffer({ store: { db: database.executor }, clock: () => THURSDAY_NOON, schedule: () => null, cancel: () => undefined }),
      content: () => content,
      clock: () => THURSDAY_NOON,
      onSignOfLife,
    });
    tracker.notePersonScroll(5);
    expect(onSignOfLife).toHaveBeenCalledTimes(1);
    tracker.reportPage(5);
    expect(onSignOfLife).toHaveBeenCalledTimes(1);
    tracker.reportPage(6);
    expect(onSignOfLife).toHaveBeenCalledTimes(2);
    database.database.close();
  });
});
