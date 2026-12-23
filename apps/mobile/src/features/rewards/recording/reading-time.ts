import { addActivity, localDateKey, type RewardsStore } from '../data/activity-repository';
import { METRICS } from '../data/metrics';
import { activityBuffer, type ActivityBuffer } from './buffer';

/** Without a sign of life (opening the reader, a page change or a scroll) for this long, counting stops. */
export const IDLE_LIMIT_MS = 5 * 60_000;

/** Seconds are written about once a minute while counting, and on every stop. */
export const COMMIT_INTERVAL_MS = 60_000;

/**
 * A slice longer than this cannot be reading: the timers were late because the device slept or the JS thread stalled.
 * Each slice is clamped to it, so a stall adds at most this much.
 */
export const MAX_SLICE_MS = 2 * COMMIT_INTERVAL_MS;

type Segment = { mono: number; wall: number };

export type ReadingTimeOptions = {
  buffer: ActivityBuffer;
  /** The wall clock (ms). It only dates the seconds, so it may move when the device clock is changed. */
  wall?: () => number;
  /** A monotonic clock (ms). It measures every slice, so a clock change never adds or removes time. */
  monotonic?: () => number;
  schedule?: (run: () => void, ms: number) => unknown;
  cancel?: (handle: unknown) => void;
};

const defaultSchedule = (run: () => void, ms: number): unknown => setTimeout(run, ms);
const defaultCancel = (handle: unknown): void => clearTimeout(handle as ReturnType<typeof setTimeout>);
export const defaultMonotonic = (): number => (typeof performance !== 'undefined' ? performance.now() : Date.now());

/**
 * Counts the seconds the reader is on screen with the person reading. Time runs only while the reader is focused and the
 * app is active. Opening the reader or coming back to it starts it, as does a page change or a scroll (the signs of life),
 * and 5 minutes without one stops it: that idle
 * stretch counts only up to those 5 minutes. A stop (blur, background, unmount) writes what it has counted.
 *
 * Whole seconds go to the buffer through `addActivity`, dated by the wall clock at each piece, so a stretch that crosses
 * midnight is split between the two local days. The sub-second remainder is carried over, so nothing is lost or counted
 * twice. Only the buffer's tasks write, so a tap never waits for the database.
 */
export class ReadingTimeTracker {
  private focused = false;
  private active = true;
  private counting = false;
  private segment: Segment | null = null;
  private lastSignMono: number | null = null;
  private carryMs = 0;
  private commitTimer: unknown = null;
  private idleTimer: unknown = null;
  private readonly options: ReadingTimeOptions;
  private screenListener: ((onScreen: boolean) => void) | null = null;

  constructor(options: ReadingTimeOptions) {
    this.options = options;
  }

  /** Tells `listener` when the reader comes on screen (focused, app active) and when it leaves it. */
  setScreenListener(listener: (onScreen: boolean) => void): void {
    this.screenListener = listener;
  }

  /** The reader gained or lost focus. Losing it stops counting. */
  setFocused(value: boolean): void {
    if (this.focused === value) {
      return;
    }
    this.focused = value;
    this.refresh();
  }

  /** The app became active or left the foreground. Leaving it stops counting. */
  setActive(value: boolean): void {
    if (this.active === value) {
      return;
    }
    this.active = value;
    this.refresh();
  }

  /** A page change or a scroll. It starts counting, or keeps it going. */
  signOfLife(): void {
    const mono = this.monotonic();
    this.lastSignMono = mono;
    if (!this.shouldRun()) {
      return;
    }
    if (!this.counting) {
      this.start(mono);
    } else {
      this.armIdle();
    }
  }

  /** Stops counting and writes what is counted. Safe to call more than once. */
  stop(): void {
    if (this.counting) {
      this.commitTo(this.monotonic());
    }
    this.counting = false;
    this.segment = null;
    this.cancelTimers();
  }

  private shouldRun(): boolean {
    return this.focused && this.active;
  }

  /** After a focus or app change: opening the reader, or coming back to it, is itself a sign of life. */
  private refresh(): void {
    this.screenListener?.(this.shouldRun());
    if (this.shouldRun()) {
      this.signOfLife();
    } else {
      this.stop();
    }
  }

  private start(mono: number): void {
    this.counting = true;
    this.segment = { mono, wall: this.wall() };
    this.armCommit();
    this.armIdle();
  }

  private armCommit(): void {
    this.clearCommit();
    const schedule = this.options.schedule ?? defaultSchedule;
    this.commitTimer = schedule(() => this.onCommit(), COMMIT_INTERVAL_MS);
  }

  private armIdle(): void {
    this.clearIdle();
    const schedule = this.options.schedule ?? defaultSchedule;
    const left = Math.max(0, (this.lastSignMono ?? 0) + IDLE_LIMIT_MS - this.monotonic());
    this.idleTimer = schedule(() => this.onIdle(), left);
  }

  private onCommit(): void {
    this.commitTimer = null;
    if (!this.counting) {
      return;
    }
    const mono = this.monotonic();
    this.commitTo(mono);
    this.segment = { mono, wall: this.wall() };
    this.armCommit();
  }

  /** The idle limit passed: counting stops at the last sign of life plus the limit, not later. */
  private onIdle(): void {
    this.idleTimer = null;
    if (!this.counting) {
      return;
    }
    const end = Math.min((this.lastSignMono ?? 0) + IDLE_LIMIT_MS, this.monotonic());
    this.commitTo(end);
    this.counting = false;
    this.segment = null;
    this.clearCommit();
  }

  /** Writes the slice from the segment's start up to monotonic time `endMono`, and starts no new segment. */
  private commitTo(endMono: number): void {
    const segment = this.segment;
    if (segment === null) {
      return;
    }
    const sliceMs = Math.min(Math.max(0, endMono - segment.mono), MAX_SLICE_MS);
    const endWall = this.wall() - (this.monotonic() - endMono);
    this.writeSlice(segment.wall, endWall, sliceMs);
  }

  /**
   * Splits a slice at the next local midnight after its start. The part before midnight is dated at its start (the day it
   * began on) and the rest at its end.
   */
  private writeSlice(startWall: number, endWall: number, sliceMs: number): void {
    if (sliceMs <= 0) {
      return;
    }
    const midnight = nextLocalMidnight(startWall);
    if (endWall >= midnight && localDateKey(endWall) !== localDateKey(startWall)) {
      const before = Math.min(Math.max(0, midnight - startWall), sliceMs);
      this.addMs(before, startWall);
      this.addMs(sliceMs - before, endWall);
      return;
    }
    this.addMs(sliceMs, endWall);
  }

  private addMs(ms: number, at: number): void {
    if (ms <= 0) {
      return;
    }
    this.carryMs += ms;
    const seconds = Math.floor(this.carryMs / 1000);
    this.carryMs -= seconds * 1000;
    if (seconds > 0) {
      this.options.buffer.defer((store: RewardsStore) => {
        addActivity(METRICS.quranReadSeconds, seconds, { db: store.db, now: () => at });
        return true;
      });
    }
  }

  private cancelTimers(): void {
    this.clearCommit();
    this.clearIdle();
  }

  private clearCommit(): void {
    if (this.commitTimer !== null) {
      (this.options.cancel ?? defaultCancel)(this.commitTimer);
      this.commitTimer = null;
    }
  }

  private clearIdle(): void {
    if (this.idleTimer !== null) {
      (this.options.cancel ?? defaultCancel)(this.idleTimer);
      this.idleTimer = null;
    }
  }

  private wall(): number {
    return this.options.wall?.() ?? Date.now();
  }

  private monotonic(): number {
    return (this.options.monotonic ?? defaultMonotonic)();
  }
}

/** The first local midnight strictly after `ms`. DST-safe: the constructor rolls the day over. */
export function nextLocalMidnight(ms: number): number {
  const date = new Date(ms);
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1, 0, 0, 0, 0).getTime();
}

/** The app's tracker. The reader's page and scroll calls (`page-turns.ts`) and the reader hook drive it. */
export const readingTime = new ReadingTimeTracker({ buffer: activityBuffer });
