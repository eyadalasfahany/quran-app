import type { DatabaseSync } from 'node:sqlite';

import type { SqlExecutor } from '@/core/db/sql-executor';

import { openAzkarUserDb } from '../../../../jest/azkar-test-db';
import { METRICS } from '../data/metrics';
import { ActivityBuffer } from './buffer';
import {
  COMMIT_INTERVAL_MS,
  IDLE_LIMIT_MS,
  MAX_SLICE_MS,
  ReadingTimeTracker,
  nextLocalMidnight,
} from './reading-time';

// 6 Jan 2026 at 12:00 local. Every timestamp below is local time, so the tests do not depend on the machine's zone.
const NOON = new Date(2026, 0, 6, 12, 0).getTime();
const SECOND = 1_000;
const MINUTE = 60 * SECOND;

type FakeTimer = { id: number; at: number; run: () => void };

/**
 * A fake clock with one scheduler. `mono` is the monotonic clock; the wall clock is `mono + wallOffset`, so a test can move
 * the device clock without moving the monotonic one. `advance` fires the timers that fall due, in order.
 */
function fakeClock(start: number) {
  let mono = 0;
  let wallOffset = start;
  let nextId = 1;
  let timers: FakeTimer[] = [];

  const advance = (ms: number): void => {
    const target = mono + ms;
    for (;;) {
      const due = timers.filter((timer) => timer.at <= target).sort((a, b) => a.at - b.at || a.id - b.id)[0];
      if (due === undefined) {
        break;
      }
      timers = timers.filter((timer) => timer !== due);
      mono = due.at;
      due.run();
    }
    mono = target;
  };

  return {
    advance,
    mono: () => mono,
    jumpMono: (ms: number) => {
      mono += ms;
    },
    wall: () => mono + wallOffset,
    moveWallClock: (ms: number) => {
      wallOffset += ms;
    },
    schedule: (run: () => void, ms: number): unknown => {
      const id = nextId;
      nextId += 1;
      timers.push({ id, at: mono + ms, run });
      return id;
    },
    cancel: (handle: unknown): void => {
      timers = timers.filter((timer) => timer.id !== handle);
    },
    pendingTimers: () => timers.length,
  };
}

describe('ReadingTimeTracker', () => {
  let database: DatabaseSync;
  let executor: SqlExecutor;
  let clock: ReturnType<typeof fakeClock>;
  let buffer: ActivityBuffer;
  let tracker: ReadingTimeTracker;

  beforeEach(() => {
    const opened = openAzkarUserDb();
    database = opened.database;
    executor = opened.executor;
    clock = fakeClock(NOON);
    // The buffer's own timer is never armed here: the tests flush it explicitly.
    buffer = new ActivityBuffer({ store: { db: executor }, clock: clock.wall, schedule: () => null, cancel: () => undefined });
    tracker = new ReadingTimeTracker({
      buffer,
      wall: clock.wall,
      monotonic: clock.mono,
      schedule: clock.schedule,
      cancel: clock.cancel,
    });
  });

  afterEach(() => {
    buffer.drop();
    database.close();
  });

  /** Writes what the buffer holds, then returns the stored seconds per local day. */
  function storedByDay(): Record<string, number> {
    buffer.flush();
    const rows = database
      .prepare('SELECT date, value FROM activity_days WHERE metric = ? ORDER BY date')
      .all(METRICS.quranReadSeconds) as { date: string; value: number }[];
    return Object.fromEntries(rows.map((row) => [row.date, row.value]));
  }

  function storedTotal(): number {
    return Object.values(storedByDay()).reduce((total, seconds) => total + seconds, 0);
  }

  it('has the metric name the brief names', () => {
    expect(METRICS.quranReadSeconds).toBe('quran_read_seconds');
  });

  it('counts nothing until the reader opens, then counts its first page without a page turn or a scroll', () => {
    tracker.signOfLife();
    clock.advance(MINUTE);
    expect(storedTotal()).toBe(0);
    tracker.setFocused(true);
    clock.advance(MINUTE);
    tracker.stop();
    expect(storedTotal()).toBe(60);
  });

  it('counts the focused, active time in whole seconds', () => {
    tracker.setFocused(true);
    tracker.signOfLife();
    clock.advance(150 * SECOND);
    tracker.stop();
    expect(storedTotal()).toBe(150);
  });

  it('writes about once a minute while counting, not on every sign of life', () => {
    tracker.setFocused(true);
    tracker.signOfLife();
    clock.advance(COMMIT_INTERVAL_MS - 1);
    buffer.flush();
    expect(storedTotal()).toBe(0);
    clock.advance(1);
    expect(storedTotal()).toBe(60);
    tracker.signOfLife();
    tracker.signOfLife();
    clock.advance(30 * SECOND);
    expect(storedTotal()).toBe(60);
  });

  it('writes through the buffer, so nothing reaches the database before it flushes', () => {
    const run = jest.spyOn(executor, 'run');
    tracker.setFocused(true);
    tracker.signOfLife();
    clock.advance(COMMIT_INTERVAL_MS);
    expect(run).not.toHaveBeenCalled();
    buffer.flush();
    expect(run).toHaveBeenCalled();
  });

  it('carries the sub-second remainder, so nothing is lost or counted twice', () => {
    tracker.setFocused(true);
    tracker.signOfLife();
    clock.advance(1_500);
    tracker.stop();
    expect(storedTotal()).toBe(1);
    tracker.setFocused(true);
    tracker.signOfLife();
    clock.advance(1_000);
    tracker.stop();
    expect(storedTotal()).toBe(2);
    tracker.setFocused(true);
    tracker.signOfLife();
    clock.advance(500);
    tracker.stop();
    expect(storedTotal()).toBe(3);
  });

  it('stops on blur and counts nothing while the reader is out of focus', () => {
    tracker.setFocused(true);
    tracker.signOfLife();
    clock.advance(40 * SECOND);
    tracker.setFocused(false);
    clock.advance(10 * MINUTE);
    expect(storedTotal()).toBe(40);
  });

  it('stops on background and resumes on the way back, with no lost or doubled time', () => {
    tracker.setFocused(true);
    tracker.signOfLife();
    clock.advance(30 * SECOND);
    tracker.setActive(false);
    clock.advance(2 * MINUTE);
    tracker.setActive(true);
    clock.advance(20 * SECOND);
    tracker.stop();
    expect(storedTotal()).toBe(50);
  });

  it('counts again on the way back from a long lock, and never the lock itself', () => {
    tracker.setFocused(true);
    tracker.signOfLife();
    clock.advance(30 * SECOND);
    tracker.setActive(false);
    clock.advance(IDLE_LIMIT_MS + MINUTE);
    tracker.setActive(true);
    clock.advance(20 * SECOND);
    tracker.stop();
    expect(storedTotal()).toBe(50);
  });

  it('stops on unmount, which the hook reaches through stop()', () => {
    tracker.setFocused(true);
    tracker.signOfLife();
    clock.advance(45 * SECOND);
    tracker.stop();
    clock.advance(10 * MINUTE);
    expect(storedTotal()).toBe(45);
    expect(clock.pendingTimers()).toBe(0);
  });

  it('stops after the idle limit and counts that stretch only up to the limit', () => {
    tracker.setFocused(true);
    tracker.signOfLife();
    clock.advance(IDLE_LIMIT_MS + 2 * MINUTE);
    expect(storedTotal()).toBe(IDLE_LIMIT_MS / SECOND);
    clock.advance(MINUTE);
    tracker.stop();
    expect(storedTotal()).toBe(IDLE_LIMIT_MS / SECOND);
  });

  it('resumes with the next sign of life after an idle stretch', () => {
    tracker.setFocused(true);
    tracker.signOfLife();
    clock.advance(IDLE_LIMIT_MS + MINUTE);
    tracker.signOfLife();
    clock.advance(MINUTE);
    tracker.stop();
    expect(storedTotal()).toBe(IDLE_LIMIT_MS / SECOND + 60);
  });

  it('keeps counting while touches or page changes keep coming, however long the reading', () => {
    tracker.setFocused(true);
    tracker.signOfLife();
    for (let step = 0; step < 12; step += 1) {
      clock.advance(IDLE_LIMIT_MS - MINUTE);
      tracker.signOfLife();
    }
    tracker.stop();
    expect(storedTotal()).toBe(12 * (IDLE_LIMIT_MS - MINUTE) / SECOND);
  });

  it('splits a stretch over midnight between the two local days', () => {
    const start = new Date(2026, 0, 6, 23, 58, 30).getTime();
    clock = fakeClock(start);
    buffer.drop();
    buffer = new ActivityBuffer({ store: { db: executor }, clock: clock.wall, schedule: () => null, cancel: () => undefined });
    tracker = new ReadingTimeTracker({
      buffer,
      wall: clock.wall,
      monotonic: clock.mono,
      schedule: clock.schedule,
      cancel: clock.cancel,
    });
    tracker.setFocused(true);
    tracker.signOfLife();
    clock.advance(5 * MINUTE);
    tracker.stop();
    expect(storedByDay()).toEqual({ '2026-01-06': 90, '2026-01-07': 210 });
  });

  it('computes the next local midnight after a timestamp', () => {
    expect(nextLocalMidnight(new Date(2026, 0, 6, 23, 59).getTime())).toBe(new Date(2026, 0, 7).getTime());
    expect(nextLocalMidnight(new Date(2026, 0, 6, 0, 0).getTime())).toBe(new Date(2026, 0, 7).getTime());
  });

  it('is not moved by a device clock set backwards', () => {
    tracker.setFocused(true);
    tracker.signOfLife();
    clock.advance(30 * SECOND);
    clock.moveWallClock(-2 * 60 * MINUTE);
    clock.advance(30 * SECOND);
    tracker.stop();
    expect(storedTotal()).toBe(60);
  });

  it('is not moved by a device clock set forwards by days', () => {
    tracker.setFocused(true);
    tracker.signOfLife();
    clock.advance(30 * SECOND);
    clock.moveWallClock(3 * 24 * 60 * MINUTE);
    clock.advance(30 * SECOND);
    tracker.stop();
    expect(storedTotal()).toBe(60);
  });

  it('clamps a stall, so a late timer cannot add a huge stretch', () => {
    tracker.setFocused(true);
    tracker.signOfLife();
    clock.jumpMono(10 * MINUTE);
    tracker.stop();
    expect(storedTotal()).toBe(MAX_SLICE_MS / SECOND);
  });

  it('treats a page change or a scroll the same way in every reading mode', () => {
    // The reader's page and scroll calls end up as sign-of-life calls, whichever mode shows the page.
    tracker.setFocused(true);
    tracker.signOfLife();
    clock.advance(4 * MINUTE);
    tracker.signOfLife();
    clock.advance(4 * MINUTE);
    tracker.signOfLife();
    clock.advance(4 * MINUTE);
    tracker.stop();
    expect(storedTotal()).toBe(12 * MINUTE / SECOND);
  });
});
