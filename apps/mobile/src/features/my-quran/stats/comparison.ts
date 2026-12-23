import type { DayRange, Period } from './period';
import { periodRange, previousRange } from './period';
import type { RangeSum } from './series';

export type Comparison = { current: number; previous: number };

/**
 * This period so far against the same number of days before it. `sumOf` sums a range. Null when the earlier part has no
 * data at all, when any of its days is unknown, and always for `all`.
 */
export function comparison(period: Period, today: string, sumOf: (range: DayRange) => RangeSum): Comparison | null {
  const previous = previousRange(period, today);
  if (previous === null) {
    return null;
  }
  const earlier = sumOf(previous);
  if (!earlier.hasData || !earlier.complete || earlier.total === null) {
    return null;
  }
  const current = sumOf({ start: periodRange(period, today, null).start, end: today });
  if (current.total === null) {
    return null;
  }
  return { current: current.total, previous: earlier.total };
}
