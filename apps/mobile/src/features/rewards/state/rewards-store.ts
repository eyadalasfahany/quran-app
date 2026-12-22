import { useMemo, useSyncExternalStore } from 'react';

import type { Celebration, RewardsView, StreakId, StreakMonth, StreaksView } from './contract';
import { currentEngine, subscribeViews } from './hub';

const noSnapshot = (): null => null;

/** The screen's data, or null until the databases are ready. Re-renders when it changes. */
export function useRewards(): RewardsView | null {
  return useSyncExternalStore(subscribeViews, () => currentEngine()?.rewards ?? null, noSnapshot);
}

/** The two streaks alone, for Home. Never builds the badge snapshot. Null until ready. */
export function useStreaks(): StreaksView | null {
  return useSyncExternalStore(subscribeViews, () => currentEngine()?.streakView ?? null, noSnapshot);
}

/** One month of a streak's calendar. */
export function useStreakMonth(streak: StreakId, year: number, month: number): StreakMonth | null {
  const version = useSyncExternalStore(subscribeViews, () => currentEngine()?.version ?? 0, () => 0);
  // `version` is a change counter: a new value means the streak data may have changed, so the month is read again.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => currentEngine()?.streakMonth(streak, year, month) ?? null, [version, streak, year, month]);
}

/** What to celebrate now, or null. The gate decides when it may show. */
export function useCelebration(): Celebration | null {
  return useSyncExternalStore(subscribeViews, () => currentEngine()?.celebration ?? null, noSnapshot);
}

/** The person closed the celebration: those badges are never celebrated again. */
export function finishCelebration(shown: Celebration): void {
  currentEngine()?.finishCelebration(shown);
}

/** Called after «مسح البيانات» removed the personal data: the runtime forgets what it showed and reads the empty state. */
export function resetRewardsStore(): void {
  currentEngine()?.reset();
}
