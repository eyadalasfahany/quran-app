import type { components } from '@quran/api-contract';

export type StreakBand = components['schemas']['StreakBand'];

/** The band a streak length falls in (ADR 0137): 0, 1 to 6, 7 to 29, 30 to 99, 100 or more. */
export function streakBandOf(days: number): StreakBand {
  if (days >= 100) {
    return '100_plus';
  }
  if (days >= 30) {
    return '30_99';
  }
  if (days >= 7) {
    return '7_29';
  }
  if (days >= 1) {
    return '1_6';
  }
  return 'none';
}
