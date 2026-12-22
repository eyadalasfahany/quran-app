import { activityRange, localDateKey, type RewardsStore } from '@/features/rewards/data/activity-repository';
import { METRICS } from '@/features/rewards/data/metrics';
import { addDays } from '@/features/rewards/data/streak';

/**
 * How many of the last `days` days, today included, counted for the reading streak (`reading_day` above zero). Reads
 * `activity_days` only, so it agrees with the streak screen.
 */
export function readingDaysInLast(days: number, now: number, store?: RewardsStore): number {
  const today = localDateKey(now);
  const from = addDays(today, -(days - 1));
  const rows = activityRange(from, today, METRICS.readingDay, store);
  return rows.filter((row) => row.metric === METRICS.readingDay && row.date >= from && row.value > 0).length;
}
