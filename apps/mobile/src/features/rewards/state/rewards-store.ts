// Stub with the final signatures (brief R8a replaces the bodies). The screens are built against these.
import type { Celebration, RewardsView, StreakId, StreakMonth, StreaksView } from './contract';

/** The screen's data, or null until the databases are ready. Re-renders when it changes. */
export function useRewards(): RewardsView | null {
  return null;
}

/** The two streaks alone, for Home. Never builds the badge snapshot. Null until ready. */
export function useStreaks(): StreaksView | null {
  return null;
}

/** One month of a streak's calendar. */
export function useStreakMonth(_streak: StreakId, _year: number, _month: number): StreakMonth | null {
  return null;
}

/** What to celebrate now, or null. The gate decides when it may show. */
export function useCelebration(): Celebration | null {
  return null;
}

/** The person closed the celebration: those badges are never celebrated again. */
export function finishCelebration(_shown: Celebration): void {}
