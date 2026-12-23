import { addDays, computeStreak, type PauseRange } from '@/features/rewards/data/streak';

import { streakBandOf, type StreakBand } from './streak-band';

/**
 * The Quran reading streak as it stood at the end of `date` (ADR 0137). The rewards engine is asked as of the next day,
 * with only the credits up to `date`: the run that ends on `date` (or skips back over paused days) is the streak, and a
 * `date` with no credit and no pause has broken it, so the band is none.
 */
export function streakBandAt(date: string, readingDays: readonly string[], pauses: readonly PauseRange[]): StreakBand {
  const credited = readingDays.filter((day) => day <= date);
  const summary = computeStreak({
    credited,
    pauses,
    today: addDays(date, 1),
    beforeDhuhr: false,
    allowMakeup: false,
  });
  return streakBandOf(summary.current);
}
