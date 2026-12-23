import { useMemo } from 'react';

import { useNow, usePrayerLocation, useTodayTimes } from '@/features/salah/hooks';
import type { PrayerTimesOutput } from '@/features/salah/data/prayer-times';

import { isTime } from '../data/next-prayer';
import { sunPosition, type SunPosition } from '../components/sun-path';

// The hero's sky, sun path and timeline change at prayer times, so a minute tick is enough.
export const HOME_SKY_TICK_MS = 60_000;

export type HomeSky = {
  now: Date;
  /** Today's times, or null without a location or where a polar latitude gives no time. */
  times: PrayerTimesOutput | null;
  sun: SunPosition | null;
};

/** Today's prayer times and the sun's place on the hero (ADR 0116). The hero is night from Maghrib until Fajr. */
export function useHomeSky(): HomeSky {
  const { coords } = usePrayerLocation();
  const now = useNow(HOME_SKY_TICK_MS);
  const today = useTodayTimes(coords, now);
  const times = today !== null && isTime(today.fajr) && isTime(today.sunrise) && isTime(today.maghrib) ? today : null;
  const sun = useMemo(() => (times ? sunPosition(now, times) : null), [now, times]);
  return { now, sun, times };
}
