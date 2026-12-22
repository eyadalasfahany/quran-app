import { fireEvent } from '@testing-library/react-native';
import { router } from 'expo-router';

import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { flatStyle, locales, renderUi } from '../../../../jest/render-ui';

import { StreakChip } from './StreakChip';

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));

// The streak view the chip reads; null until a test sets one (the stub's value before the databases open).
const mockView: { value: unknown } = { value: null };
jest.mock('../state/rewards-store', () => ({
  useStreaks: () => mockView.value,
}));

function view(reading: { current: number; todayDone: boolean; atRisk?: 'none' | 'today' | 'makeup' }) {
  return {
    reading: { current: reading.current, longest: reading.current, total: reading.current, todayDone: reading.todayDone, atRisk: reading.atRisk ?? 'today' },
    azkar: { current: 0, longest: 0, total: 0, todayDone: false, atRisk: 'none' },
    azkarToday: { morning: false, evening: false },
    activePause: null,
  };
}

describe('StreakChip', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockView.value = null;
  });

  it('draws nothing while the streaks are not read, so the card does not jump', async () => {
    const view = await renderUi(<StreakChip />);

    expect(view.queryByTestId('home-streak-chip')).toBeNull();
    expect(view.toJSON()).toBeNull();
  });

  it('shows the day count of the reading streak in Arabic numerals', async () => {
    mockView.value = view({ current: 14, todayDone: true });
    const screen = await renderUi(<StreakChip />);

    expect(screen.getByText('١٤ يومًا', { includeHiddenElements: true })).toBeTruthy();
  });

  it('shows «ابدأ اليوم» at zero days', async () => {
    mockView.value = view({ current: 0, todayDone: false, atRisk: 'none' });
    const screen = await renderUi(<StreakChip />);

    expect(screen.getByText('ابدأ اليوم', { includeHiddenElements: true })).toBeTruthy();
  });

  it('reads as a link with its count and what is still open today', async () => {
    mockView.value = view({ current: 14, todayDone: false });
    const screen = await renderUi(<StreakChip />);

    expect(screen.getByRole('link', { name: 'مواظبة القراءة: ١٤ يومًا، اقرأ صفحة اليوم' })).toBeOnTheScreen();
  });

  it('says it is done when today is read', async () => {
    mockView.value = view({ current: 3, todayDone: true });
    const screen = await renderUi(<StreakChip />);

    expect(screen.getByRole('link', { name: /قرأت اليوم/ })).toBeOnTheScreen();
  });

  it('opens the rewards screen when pressed', async () => {
    mockView.value = view({ current: 2, todayDone: true });
    const screen = await renderUi(<StreakChip />);

    fireEvent.press(screen.getByTestId('home-streak-chip'));

    expect(router.push).toHaveBeenCalledWith('/rewards');
  });

  it('has a touch area of at least 44 pt, with the pill at 32 pt', async () => {
    mockView.value = view({ current: 2, todayDone: true });
    const screen = await renderUi(<StreakChip />);
    const style = flatStyle(screen.getByTestId('home-streak-chip').props.style);

    expect(style.minHeight).toBeGreaterThanOrEqual(44);
    expect(style.marginVertical).toBe(-6);
  });

  it.each(locales)('renders in %s', async (locale) => {
    mockView.value = view({ current: 5, todayDone: true });
    const screen = await renderUi(<StreakChip />, { locale });

    expect(screen.getByTestId('home-streak-chip')).toBeOnTheScreen();
  });

  it('uses theme tokens rather than raw colours', () => {
    expect(rawColorLiteralsInFeature('src/features/rewards/components/StreakChip.tsx')).toEqual([]);
  });
});
