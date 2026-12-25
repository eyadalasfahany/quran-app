import { useMemo } from 'react';

import { useClockValue } from '@/core/time/useClockValue';

import { azkarPeriodKey } from './azkar-period';
import { periodKey } from './progress';

/**
 * The local date and period keys that a «today» value depends on: the daily and nightly keys (midnight and 04:00) and
 * the after-prayer key (each prayer). The clock moves only when one of them rolls over.
 */
export function periodClock(now: Date): string {
  return `${periodKey('daily', now)}|${periodKey('nightly', now)}|${azkarPeriodKey('per_prayer', now)}`;
}

/** Now, as a Date that changes only when a period rolls over (midnight, 04:00, or a prayer). */
export function useAzkarNow(): Date {
  const clock = useClockValue(periodClock);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `clock` is the trigger: a new period reads a new date
  return useMemo(() => new Date(), [clock]);
}
