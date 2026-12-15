import { renderHook } from '@testing-library/react-native';

import { i18n } from '@/core/i18n';
import { useDailyGoals } from '@/features/daily-goals/hooks/useDailyGoals';

import { useReadingDays } from '../data/hooks';
import type { DayPages } from '../data/types';

import { useReadingStats } from './useReadingStats';

jest.mock('../data/hooks', () => ({ useReadingDays: jest.fn() }));
jest.mock('@/features/daily-goals/hooks/useDailyGoals', () => ({ useDailyGoals: jest.fn() }));

// Today is 20 Dec 2026 (local time), so the fixture rows are fixed.
const TODAY_DATE = new Date(2026, 11, 20, 12);

function withDays(days: DayPages[], pagesTarget = 5, pagesHistory: { from: string; target: number }[] = []) {
  jest.mocked(useReadingDays).mockReturnValue(days);
  jest.mocked(useDailyGoals).mockReturnValue({
    goals: { misbahaTarget: null, pagesHistory, pagesTarget, sessions: [], wird: false } as unknown as ReturnType<
      typeof useDailyGoals
    >['goals'],
    update: jest.fn(),
  });
}

describe('useReadingStats', () => {
  beforeEach(async () => {
    jest.useFakeTimers();
    jest.setSystemTime(TODAY_DATE);
    await i18n.changeLanguage('ar');
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('derives today, the streaks and the goal days from the day rows', async () => {
    withDays([
      { date: '2026-12-17', pages: 1 },
      { date: '2026-12-18', pages: 5 },
      { date: '2026-12-19', pages: 6 },
      { date: '2026-12-20', pages: 3 },
    ]);

    const { result } = await renderHook(() => useReadingStats());

    expect(result.current.hasData).toBe(true);
    expect(result.current.today).toBe('2026-12-20');
    expect(result.current.target).toBe(5);
    expect(result.current.todayPages).toBe(3);
    // Today's goal is not met yet, so the run ending yesterday still counts (ADR 0116 §4).
    expect(result.current.streak).toBe(2);
    expect(result.current.longest).toBe(2);
    expect(result.current.goalDays30).toBe(2);
    expect(result.current.weekDays).toHaveLength(7);
  });

  it('judges each past day by the goal in force that day, and today by the current goal', async () => {
    // The goal was 1 page from 1 Dec and became 5 pages on 18 Dec.
    withDays(
      [
        { date: '2026-12-17', pages: 1 },
        { date: '2026-12-18', pages: 5 },
        { date: '2026-12-19', pages: 1 },
        { date: '2026-12-20', pages: 5 },
      ],
      5,
      [
        { from: '2026-12-01', target: 1 },
        { from: '2026-12-18', target: 5 },
      ],
    );

    const { result } = await renderHook(() => useReadingStats());

    expect(result.current.target).toBe(5);
    expect(result.current.streak).toBe(1);
    expect(result.current.longest).toBe(2);
    expect(result.current.goalDays30).toBe(3);
    // Today is Sunday 20 Dec; the Arabic week starts on Saturday 19 Dec, which is missed under the 5-page goal.
    expect(result.current.weekDays[0]?.date).toBe('2026-12-19');
    expect(result.current.weekDays[0]?.state).toBe('missed');
  });

  it('has no data before any page is read', async () => {
    withDays([{ date: '2026-12-20', pages: 0 }]);

    const { result } = await renderHook(() => useReadingStats());

    expect(result.current.hasData).toBe(false);
    expect(result.current.streak).toBe(0);
    expect(result.current.todayPages).toBe(0);
  });

  it('takes the week start from the app language', async () => {
    withDays([]);

    const { result } = await renderHook(() => useReadingStats());

    expect(result.current.weekStart).toBe(6);
  });

  it('summarises a period from the same rows', async () => {
    withDays([
      // The week starts on Saturday in Arabic (weekStart 6), so 19 Dec is its first day and 18 Dec is last week's.
      { date: '2026-12-18', pages: 9 },
      { date: '2026-12-19', pages: 5 },
      { date: '2026-12-20', pages: 3 },
    ]);

    const { result } = await renderHook(() => useReadingStats());

    const week = result.current.summary('week');
    expect(week.period).toBe('week');
    expect(week.pages).toBe(8);
    expect(week.daysRead).toBe(2);
  });
});
