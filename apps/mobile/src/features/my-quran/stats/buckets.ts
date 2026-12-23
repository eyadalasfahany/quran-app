import { addDays } from '@/features/rewards/data/streak';

import { addMonths, monthEndOf, monthStartOf, type DayRange, type Period } from './period';

/**
 * One chart bar. `value` is null for a future bar and for a bar whose days are all unknown. A future bar is never zero.
 * `key` is the day ('YYYY-MM-DD') for week and month, and the month ('YYYY-MM') for year and all.
 */
export type Bucket = { key: string; start: string; end: string; value: number | null; future: boolean };

/**
 * The chart bars of a period: one per day for week and month, one per month for year and all. `dayValue` gives a day's
 * value (null when unknown). Empty days are zero. Days after `today` are future, and a month that has not started by today
 * is future too.
 */
export function buckets(period: Period, range: DayRange, today: string, dayValue: (date: string) => number | null): Bucket[] {
  if (period === 'week' || period === 'month') {
    const result: Bucket[] = [];
    for (let date = range.start; date <= range.end; date = addDays(date, 1)) {
      const future = date > today;
      result.push({ key: date, start: date, end: date, value: future ? null : dayValue(date), future });
    }
    return result;
  }
  const result: Bucket[] = [];
  for (let month = monthStartOf(range.start); month <= range.end; month = addMonths(month, 1)) {
    const start = month < range.start ? range.start : month;
    const monthEnd = monthEndOf(month);
    const end = monthEnd > range.end ? range.end : monthEnd;
    const future = start > today;
    result.push({ key: month.slice(0, 7), start, end, value: future ? null : sumDays(start, end, today, dayValue), future });
  }
  return result;
}

/** The sum of the known days from `start` to `end`, up to `today`. Null when every day is unknown. */
function sumDays(start: string, end: string, today: string, dayValue: (date: string) => number | null): number | null {
  const last = end < today ? end : today;
  let total: number | null = null;
  for (let date = start; date <= last; date = addDays(date, 1)) {
    const value = dayValue(date);
    if (value !== null) {
      total = (total ?? 0) + value;
    }
  }
  return total;
}
