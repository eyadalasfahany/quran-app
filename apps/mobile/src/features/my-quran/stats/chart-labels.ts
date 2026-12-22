import type { Bucket } from './buckets';
import type { Period } from './period';

/** Past bars keep their axis label; the rest stay sparse so no two labels overlap. */
const MONTH_LABEL_EVERY = 5;
const ALL_MAX_LABELS = 6;

/**
 * Which bars get an axis label. Week shows all seven days; a month shows every fifth day; a year shows its twelve months;
 * «all» shows at most six.
 */
export function labelledIndexes(period: Period, count: number): Set<number> {
  const indexes = new Set<number>();
  if (period === 'all') {
    const step = Math.max(1, Math.ceil(count / ALL_MAX_LABELS));
    for (let index = 0; index < count; index += step) {
      indexes.add(index);
    }
    return indexes;
  }
  const every = period === 'month' ? MONTH_LABEL_EVERY : 1;
  for (let index = 0; index < count; index += every) {
    indexes.add(index);
  }
  return indexes;
}

/** The bar of today (or of the current month or year): the last bar that is not in the future. -1 when none is. */
export function todayIndex(buckets: readonly Bucket[]): number {
  for (let index = buckets.length - 1; index >= 0; index -= 1) {
    if (!buckets[index]?.future) {
      return index;
    }
  }
  return -1;
}

/** Local noon of a 'YYYY-MM-DD' day, so the device's zone never moves its date. */
export function dayMidday(date: string): number {
  const [year = 0, month = 1, day = 1] = date.split('-').map(Number);
  return new Date(year, month - 1, day, 12, 0).getTime();
}

/** Local noon of the bar's first day. */
export function bucketMidday(bucket: Bucket): number {
  return dayMidday(bucket.start);
}
