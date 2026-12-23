import { renderHook } from '@testing-library/react-native';

import * as store from '../state/rewards-store';
import type { StreakMonth } from '../state/contract';

import { useRecentStreakStates } from './useRecentStreakStates';

function month(year: number, monthNumber: number, states: [string, 'read' | 'missed'][]): StreakMonth {
  return { year, month: monthNumber, states: new Map(states) };
}

describe('useRecentStreakStates', () => {
  it('joins the previous and the current month, so a week across the boundary is complete', async () => {
    jest.spyOn(store, 'useStreakMonth').mockImplementation((_streak, year, monthNumber) =>
      year === 2026 && monthNumber === 1
        ? month(2026, 1, [['2026-01-02', 'read']])
        : year === 2026 && monthNumber === 2
          ? month(2026, 2, [['2026-02-03', 'missed']])
          : null,
    );
    const { result } = await renderHook(() => useRecentStreakStates('reading', '2026-02-03'));
    expect(result.current).toEqual(['none', 'none', 'none', 'none', 'none', 'none', 'missed']);
    jest.restoreAllMocks();
  });

  it('reads as none while the store is not ready', async () => {
    jest.spyOn(store, 'useStreakMonth').mockReturnValue(null);
    const { result } = await renderHook(() => useRecentStreakStates('azkar', '2026-12-22'));
    expect(result.current).toHaveLength(7);
    expect(result.current.every((state) => state === 'none')).toBe(true);
    jest.restoreAllMocks();
  });
});
