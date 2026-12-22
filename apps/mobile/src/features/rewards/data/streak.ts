/**
 * The streak rules (ADR 0133 §5.2). Pure: no clock, no storage. Dates are device-local calendar days as 'YYYY-MM-DD'.
 * Day arithmetic goes through `Date.UTC`, so a daylight-saving change or a time zone never moves a date.
 */

export type PauseRange = { from: string; to: string };

export type StreakSummary = {
  current: number;
  longest: number;
  total: number;
  todayDone: boolean;
  atRisk: 'none' | 'today' | 'makeup';
};

export type DayState = 'read' | 'makeup' | 'paused' | 'missed' | 'today' | 'none';

const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const MS_PER_DAY = 86_400_000;

/** The [year, monthIndex, day] parts of a 'YYYY-MM-DD' date, for `Date.UTC`. */
function dateParts(date: string): [number, number, number] {
  const match = DATE_PATTERN.exec(date);
  if (match === null) {
    throw new Error(`Expected a YYYY-MM-DD date, got "${date}".`);
  }
  return [Number(match[1]), Number(match[2]) - 1, Number(match[3])];
}

function formatUtcDay(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

/** Adds `n` calendar days to a 'YYYY-MM-DD' date (negative `n` goes back). */
export function addDays(date: string, n: number): string {
  const [year, monthIndex, day] = dateParts(date);
  return formatUtcDay(Date.UTC(year, monthIndex, day + n));
}

function isPaused(date: string, pauses: readonly PauseRange[]): boolean {
  return pauses.some((range) => range.from <= date && date <= range.to);
}

/**
 * Walks back from `day` over days that are paused and not credited. Returns the credited day it reaches, or null when
 * a missing day (neither credited nor paused) comes first. A credited `day` is its own anchor.
 */
export function anchorDay(day: string, credited: ReadonlySet<string>, pauses: readonly PauseRange[]): string | null {
  let cursor = day;
  // Each step moves back one day through a finite set of paused days, so the walk always ends.
  for (;;) {
    if (credited.has(cursor)) {
      return cursor;
    }
    if (!isPaused(cursor, pauses)) {
      return null;
    }
    cursor = addDays(cursor, -1);
  }
}

/** Credited days up to and including `today`, as a set. Duplicates and unsorted input are fine. */
function creditedThrough(credited: readonly string[], today: string): Set<string> {
  return new Set(credited.filter((date) => date <= today));
}

/** True when every day strictly between `from` and `to` is paused. Consecutive days have no gap, so it is true. */
function gapIsPaused(from: string, to: string, pauses: readonly PauseRange[]): boolean {
  for (let day = addDays(from, 1); day < to; day = addDays(day, 1)) {
    if (!isPaused(day, pauses)) {
      return false;
    }
  }
  return true;
}

/**
 * Every run of credited days, oldest first, with the day it ends on. A paused day that is not credited neither counts
 * nor breaks a run; any other missing day does.
 */
function runsOf(credited: ReadonlySet<string>, pauses: readonly PauseRange[]): { end: string; length: number }[] {
  const runs: { end: string; length: number }[] = [];
  let previous: string | null = null;
  for (const day of [...credited].sort()) {
    const last = runs[runs.length - 1];
    if (last !== undefined && previous !== null && gapIsPaused(previous, day, pauses)) {
      last.end = day;
      last.length += 1;
    } else {
      runs.push({ end: day, length: 1 });
    }
    previous = day;
  }
  return runs;
}

/**
 * The summary of a person's reading streak. `credited` are the days that count (any order, duplicates allowed). Days
 * after `today` are ignored.
 */
export function computeStreak(input: {
  credited: readonly string[];
  pauses: readonly PauseRange[];
  today: string;
  beforeDhuhr: boolean;
  allowMakeup: boolean;
}): StreakSummary {
  const { pauses, today, beforeDhuhr, allowMakeup } = input;
  const credited = creditedThrough(input.credited, today);
  const yesterday = addDays(today, -1);
  const dayBeforeYesterday = addDays(today, -2);
  const todayDone = credited.has(today);
  const todayPaused = isPaused(today, pauses);

  const runs = runsOf(credited, pauses);
  const lengthEndingAt = (day: string): number => runs.find((run) => run.end === day)?.length ?? 0;
  const longest = runs.reduce((best, run) => Math.max(best, run.length), 0);

  // The run that ends today, or yesterday while today is still open, skipping back over paused days.
  let current = 0;
  let atRisk: StreakSummary['atRisk'] = 'none';
  const anchor = anchorDay(todayDone ? today : yesterday, credited, pauses);
  if (anchor !== null) {
    current = lengthEndingAt(anchor);
  }

  // One missing yesterday can still be made up before Dhuhr, when the run was alive the day before yesterday.
  const yesterdayMissing = !credited.has(yesterday) && !isPaused(yesterday, pauses);
  if (!todayDone && allowMakeup && beforeDhuhr && yesterdayMissing) {
    const madeUpAnchor = anchorDay(dayBeforeYesterday, credited, pauses);
    if (madeUpAnchor !== null) {
      current = lengthEndingAt(madeUpAnchor);
      atRisk = 'makeup';
    }
  }

  if (atRisk === 'none' && current > 0 && !todayDone && !todayPaused) {
    atRisk = 'today';
  }

  return { current, longest, total: credited.size, todayDone, atRisk };
}

/**
 * The state of every day of a month, for the calendar. `month` is 1 to 12. Credited days after `today` are ignored.
 */
export function monthDayStates(input: {
  year: number;
  month: number;
  credited: readonly string[];
  makeups: readonly string[];
  pauses: readonly PauseRange[];
  today: string;
}): Map<string, DayState> {
  const { year, month, pauses, today } = input;
  const credited = creditedThrough(input.credited, today);
  const makeups = new Set(input.makeups);
  const firstCredited = [...credited].sort()[0];
  const states = new Map<string, DayState>();

  const nextMonthStart = formatUtcDay(Date.UTC(year, month, 1));
  for (let ms = Date.UTC(year, month - 1, 1); formatUtcDay(ms) < nextMonthStart; ms += MS_PER_DAY) {
    const date = formatUtcDay(ms);
    let state: DayState;
    if (credited.has(date)) {
      state = makeups.has(date) ? 'makeup' : 'read';
    } else if (isPaused(date, pauses)) {
      state = 'paused';
    } else if (date === today) {
      state = 'today';
    } else if (date > today || firstCredited === undefined || date < firstCredited) {
      state = 'none';
    } else {
      state = 'missed';
    }
    states.set(date, state);
  }
  return states;
}

/** The dates present in both lists, distinct and ascending (the Azkar streak: morning and evening). */
export function bothDone(a: readonly string[], b: readonly string[]): string[] {
  const inB = new Set(b);
  return [...new Set(a.filter((date) => inB.has(date)))].sort();
}
