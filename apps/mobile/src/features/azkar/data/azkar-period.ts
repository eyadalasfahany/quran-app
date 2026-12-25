import type { AzkarProgressPeriod } from './model';
import { periodKey } from './progress';
import { storedPrayerPlace } from '@/features/salah/data/prayer-coordinates';

/**
 * The period key of a category's progress, from the stored place. Every write and every read of a category's progress
 * goes through it, so they agree. `per_prayer` needs the place; without one it falls back to the local day.
 */
export function azkarPeriodKey(period: AzkarProgressPeriod, now: Date): string {
  return periodKey(period, now, { coords: period === 'per_prayer' ? storedPrayerPlace() : null });
}
