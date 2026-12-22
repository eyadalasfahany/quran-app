import { addDays } from '@/features/rewards/data/streak';

import type { DayRange } from './period';

/** A metric's value on a day: a number, or null when that day is unknown (before the metric was first recorded). */
export type Series = {
  value: (date: string) => number | null;
  /** Whether a stored total exists on the day (a day with no row is a known zero for counts). */
  has: (date: string) => boolean;
};

/** The sum over a range, clamped to today. `complete` is false when any day in it is unknown. */
export type RangeSum = { total: number | null; complete: boolean; hasData: boolean };

/** A count metric: a day with no row is a known zero. */
export function countSeries(values: ReadonlyMap<string, number>): Series {
  return {
    value: (date) => values.get(date) ?? 0,
    has: (date) => values.has(date),
  };
}

/**
 * A metric whose days before `firstKnown` are unknown (reading time before the first recorded second is unknown, not
 * zero). `firstKnown` null means nothing was ever recorded, so every day is unknown.
 */
export function trackedSeries(values: ReadonlyMap<string, number>, firstKnown: string | null): Series {
  return {
    value: (date) => (firstKnown !== null && date >= firstKnown ? (values.get(date) ?? 0) : null),
    has: (date) => values.has(date),
  };
}

/** Sums a series over `range`, up to `today`. A total is null when no day in the range is known. */
export function sumRange(series: Series, range: DayRange, today: string): RangeSum {
  const last = range.end < today ? range.end : today;
  let total: number | null = null;
  let complete = true;
  let hasData = false;
  for (let date = range.start; date <= last; date = addDays(date, 1)) {
    const value = series.value(date);
    if (value === null) {
      complete = false;
    } else {
      total = (total ?? 0) + value;
    }
    hasData = hasData || series.has(date);
  }
  return { total, complete, hasData };
}
