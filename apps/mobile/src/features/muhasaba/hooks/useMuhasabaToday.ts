import { usePrayerLocation } from '@/features/salah/hooks';
import { useNow } from '@/features/salah/hooks/useNow';
import { timesFor } from '@/features/salah/data/prayer-times';

import { muhasabaDayKey } from '../data/day-key';

const MINUTE_MS = 60_000;

/** The muhasaba day of now (it ends at Fajr), checked each minute. */
export function useMuhasabaToday(): string {
  const { coords } = usePrayerLocation();
  const now = useNow(MINUTE_MS);
  return muhasabaDayKey(now, coords === null ? null : timesFor(now, coords).fajr);
}
