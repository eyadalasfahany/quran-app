import { useMemo } from 'react';

import type { DayState } from '../data/streak';
import { recentDayStates } from '../streak-month';
import { useStreakMonth } from '../state/rewards-store';
import type { StreakId } from '../state/contract';

/**
 * The last seven days of a streak, oldest first, ending on `todayKey` ('YYYY-MM-DD'). It reads the current and the
 * previous month, so the week that crosses a month boundary is complete.
 */
export function useRecentStreakStates(streak: StreakId, todayKey: string): DayState[] {
  const year = Number(todayKey.slice(0, 4));
  const month = Number(todayKey.slice(5, 7));
  const previousYear = month === 1 ? year - 1 : year;
  const previousMonth = month === 1 ? 12 : month - 1;
  const current = useStreakMonth(streak, year, month);
  const previous = useStreakMonth(streak, previousYear, previousMonth);

  return useMemo(() => {
    const states = new Map<string, DayState>([...(previous?.states ?? []), ...(current?.states ?? [])]);
    return recentDayStates(states, todayKey);
  }, [current, previous, todayKey]);
}
