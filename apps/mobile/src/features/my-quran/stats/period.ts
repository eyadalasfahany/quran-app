import { addDays } from '@/features/rewards/data/streak';

/** The periods the statistics screen shows. `all` runs from the first recorded day to today. */
export type Period = 'week' | 'month' | 'year' | 'all';

/** An inclusive range of device-local days, 'YYYY-MM-DD'. */
export type DayRange = { start: string; end: string };

/** The week starts on Saturday (6), as on the streak screen. Sunday is 0. */
export const WEEK_START_DAY = 6;

const MS_PER_DAY = 86_400_000;
const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

function parts(date: string): [number, number, number] {
  const match = DATE_PATTERN.exec(date);
  if (match === null) {
    throw new Error(`Expected a YYYY-MM-DD date, got "${date}".`);
  }
  return [Number(match[1]), Number(match[2]), Number(match[3])];
}

function utc(date: string): number {
  const [year, month, day] = parts(date);
  return Date.UTC(year, month - 1, day);
}

function formatUtc(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

/** Whole days from `from` to `to` (negative when `to` is earlier). Calendar arithmetic through UTC, so DST never shifts it. */
export function daysBetween(from: string, to: string): number {
  return Math.round((utc(to) - utc(from)) / MS_PER_DAY);
}

/** 0 for Sunday to 6 for Saturday. */
export function dayOfWeek(date: string): number {
  return new Date(utc(date)).getUTCDay();
}

export function monthStartOf(date: string): string {
  return `${date.slice(0, 7)}-01`;
}

export function monthEndOf(date: string): string {
  const [year, month] = parts(date);
  return formatUtc(Date.UTC(year, month, 0));
}

/** The first day of the month `n` months from the month of `date`. */
export function addMonths(date: string, n: number): string {
  const [year, month] = parts(date);
  return formatUtc(Date.UTC(year, month - 1 + n, 1));
}

function daysInMonth(date: string): number {
  return daysBetween(monthStartOf(date), addDays(monthEndOf(date), 1)) ;
}

function daysInYear(year: number): number {
  return daysBetween(`${year}-01-01`, `${year + 1}-01-01`);
}

/**
 * The days of a period. Week, month and year are the whole calendar period (their days after today are still in it,
 * so the caller marks them as future). `all` starts at the first recorded day, or today when nothing is recorded.
 */
export function periodRange(period: Period, today: string, firstRecorded: string | null): DayRange {
  switch (period) {
    case 'week': {
      const back = (dayOfWeek(today) - WEEK_START_DAY + 7) % 7;
      const start = addDays(today, -back);
      return { start, end: addDays(start, 6) };
    }
    case 'month':
      return { start: monthStartOf(today), end: monthEndOf(today) };
    case 'year': {
      const year = Number(today.slice(0, 4));
      return { start: `${year}-01-01`, end: `${year}-12-31` };
    }
    case 'all': {
      const start = firstRecorded !== null && firstRecorded <= today ? firstRecorded : today;
      return { start, end: today };
    }
  }
}

/**
 * The same number of days as the period so far, in the period before it: a week before, a month before, a year before.
 * A shorter earlier month (or year) is clamped to its last day. `null` for `all`, which has no earlier period.
 */
export function previousRange(period: Period, today: string): DayRange | null {
  if (period === 'all') {
    return null;
  }
  const current = periodRange(period, today, null);
  const elapsed = daysBetween(current.start, today) + 1;
  if (period === 'week') {
    const start = addDays(current.start, -7);
    return { start, end: addDays(start, elapsed - 1) };
  }
  if (period === 'month') {
    const start = addMonths(current.start, -1);
    return { start, end: addDays(start, Math.min(elapsed, daysInMonth(start)) - 1) };
  }
  const year = Number(today.slice(0, 4)) - 1;
  const start = `${year}-01-01`;
  return { start, end: addDays(start, Math.min(elapsed, daysInYear(year)) - 1) };
}
