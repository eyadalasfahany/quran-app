import { useClockValue } from '@/core/time/useClockValue';
import { usePrayerLocation, useTodayTimes } from '@/features/salah/hooks';

import { useAzkarNow } from './azkar-clock';
import { timeOfDayAzkarCategory } from './time-of-day';

/** The Azkar category for this moment: morning or evening. It flips at Asr, and by itself, without a rerender from the caller. */
export function useTimeOfDayAzkarCategory(): 'morning' | 'evening' {
  const { coords } = usePrayerLocation();
  const now = useAzkarNow();
  const times = useTodayTimes(coords, now);
  return useClockValue((current) => timeOfDayAzkarCategory(current, times));
}
