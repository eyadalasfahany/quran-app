import { fireEvent } from '@testing-library/react-native';
import { router } from 'expo-router';

import type { Period, PeriodSummary } from '../data/types';
import { useReadingStats, type ReadingStats } from '../hooks/useReadingStats';

import { renderUi } from '../../../../jest/render-ui';
import { ReadingStatsScreen } from './ReadingStatsScreen';

jest.mock('react-native-safe-area-context', () => {
  const actual = jest.requireActual<typeof import('react-native-safe-area-context')>('react-native-safe-area-context');
  return {
    ...actual,
    useSafeAreaInsets: () => ({ bottom: 0, left: 0, right: 0, top: 0 }),
  };
});

jest.mock('expo-router', () => ({
  router: { back: jest.fn(), push: jest.fn(), navigate: jest.fn() },
}));

jest.mock('@/features/reader/anchor/useLastReadVerseKey', () => ({
  useLastReadVerseKey: () => '2:80',
}));

jest.mock('../hooks/useReadingStats', () => ({
  useReadingStats: jest.fn(),
}));

function summaryFor(period: Period): PeriodSummary {
  return {
    period,
    start: '2026-12-19',
    end: '2026-12-25',
    pages: 21,
    daysRead: 4,
    averagePerReadDay: 5,
    buckets: [{ key: '2026-12-19', kind: 'day', pages: 7, isCurrent: true }],
    previousPages: 17,
    changePercent: 26,
  };
}

function withStats(overrides: Partial<ReadingStats>) {
  const stats: ReadingStats = {
    hasData: true,
    today: '2026-12-20',
    target: 5,
    todayPages: 3,
    streak: 9,
    longest: 11,
    goalDays30: 24,
    weekDays: Array.from({ length: 7 }, (_, index) => ({
      date: `2026-12-${19 + index}`,
      weekday: (6 + index) % 7,
      pages: 0,
      state: 'future' as const,
      isToday: false,
      fraction: 0,
    })),
    weekStart: 6,
    summary: summaryFor,
    ...overrides,
  };
  jest.mocked(useReadingStats).mockReturnValue(stats);
}

describe('ReadingStatsScreen', () => {
  beforeEach(() => {
    jest.mocked(router.push).mockClear();
    withStats({});
  });

  it('shows the title, today and streak card, the period card and the counting note once a page is read', async () => {
    const view = await renderUi(<ReadingStatsScreen />);

    expect(view.getByRole('header', { name: 'إحصائيات القراءة' })).toBeOnTheScreen();
    expect(view.getByTestId('today-streak-card')).toBeOnTheScreen();
    expect(view.getByTestId('period-stats-card')).toBeOnTheScreen();
    expect(view.getByText('تُحسب الصفحات التي تسجّلها بنفسك من «قراءتك» في الرئيسية.')).toBeOnTheScreen();
    expect(view.queryByTestId('reading-stats-empty')).toBeNull();
  });

  it('shows the empty state, with the continue button, before any page is read', async () => {
    withStats({ hasData: false, streak: 0, todayPages: 0 });
    const view = await renderUi(<ReadingStatsScreen />);

    expect(view.getByTestId('reading-stats-empty')).toBeOnTheScreen();
    expect(view.queryByTestId('today-streak-card')).toBeNull();
    expect(view.queryByTestId('period-stats-card')).toBeNull();
  });

  it('opens the reader at the last-read ayah from the empty state', async () => {
    withStats({ hasData: false, streak: 0, todayPages: 0 });
    const view = await renderUi(<ReadingStatsScreen />);

    await fireEvent.press(view.getByRole('button', { name: 'تابع القراءة' }));

    expect(router.push).toHaveBeenCalledWith('/read/2:80?place=1');
  });

  it('switches the period card to the pressed period', async () => {
    const view = await renderUi(<ReadingStatsScreen />);

    expect(view.queryByText('هذا الشهر')).toBeNull();
    await fireEvent.press(view.getByText('شهر'));

    expect(view.getByText('هذا الشهر')).toBeOnTheScreen();
  });

  it('shows the English wording', async () => {
    const view = await renderUi(<ReadingStatsScreen />, { locale: 'en' });

    expect(view.getByRole('header', { name: 'Reading stats' })).toBeOnTheScreen();
  });
});
