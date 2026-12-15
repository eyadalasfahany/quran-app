import { router } from 'expo-router';
import { act, fireEvent } from '@testing-library/react-native';

import { storage, storageKeys } from '@/core/storage/mmkv';
import { useAzkarAvailable, useSessionCategoryProgress } from '@/features/azkar/data';
import { useActivePlan } from '@/features/khatma/data';
import { toLocalDateString } from '@/features/khatma/data/plan';

import { renderUi } from '../../../../jest/render-ui';
import { parseDailyGoals } from '../data/goals';
import { DailyGoalsScreen } from './DailyGoalsScreen';

jest.mock('expo-router', () => ({
  router: { back: jest.fn(), canGoBack: jest.fn(() => true), push: jest.fn(), replace: jest.fn() },
  useIsFocused: () => true,
}));

jest.mock('react-native-safe-area-context', () => {
  const actual = jest.requireActual<typeof import('react-native-safe-area-context')>('react-native-safe-area-context');
  return { ...actual, useSafeAreaInsets: () => ({ bottom: 0, left: 0, right: 0, top: 0 }) };
});

jest.mock('@/features/azkar/data', () => ({
  useAzkarAvailable: jest.fn(() => true),
  useSessionCategoryProgress: jest.fn(() => [
    { completed: 0, done: false, id: 'morning', title: 'أذكار الصباح', total: 24 },
    { completed: 0, done: false, id: 'evening', title: 'أذكار المساء', total: 24 },
  ]),
}));

jest.mock('@/features/khatma/data', () => ({
  useActivePlan: jest.fn(() => ({ data: [] })),
}));

// The reminder row reads the notification service, which is not under test here; its own tests cover it.
jest.mock('@/features/settings/components/DailyReminderRow', () => {
  const { createElement } = jest.requireActual<typeof import('react')>('react');
  const { Text } = jest.requireActual<typeof import('react-native')>('react-native');
  return { DailyReminderRow: () => createElement(Text, { testID: 'daily-reminder-row' }, 'تذكير الورد') };
});

const saved = () => parseDailyGoals(storage.getString(storageKeys.dailyGoals));

describe('DailyGoalsScreen', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    storage.remove(storageKeys.dailyGoals);
    jest.mocked(useAzkarAvailable).mockReturnValue(true);
    jest.mocked(useActivePlan).mockReturnValue({ data: [] } as unknown as ReturnType<typeof useActivePlan>);
    jest.mocked(router.back).mockClear();
    jest.mocked(router.push).mockClear();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('hosts the sheet in a SheetHost, a modal card over a dimmed screen', async () => {
    const view = await renderUi(<DailyGoalsScreen />);

    expect(view.getByTestId('daily-goals-sheet').props.accessibilityViewIsModal).toBe(true);
    expect(view.getByTestId('sheet-backdrop')).toBeOnTheScreen();
    expect(view.getByRole('header', { name: 'أهدافي اليومية' })).toBeOnTheScreen();
  });

  it('shows the Azkar sessions and the misbaha goal, and nothing on by default', async () => {
    const view = await renderUi(<DailyGoalsScreen />);

    expect(view.getByTestId('goal-session-morning')).toBeOnTheScreen();
    expect(view.getByTestId('goal-session-evening')).toBeOnTheScreen();
    expect(view.getByTestId('goal-misbaha')).toBeOnTheScreen();
    expect(view.queryByTestId('goal-wird')).toBeNull();
    expect(view.queryByTestId('misbaha-target-stepper')).toBeNull();
    expect(saved()).toEqual({ misbahaTarget: null, pagesHistory: [], pagesTarget: 1, sessions: [], wird: false });
  });

  describe('the wird row', () => {
    it('is the toggle, and saves it when switched on, with an active plan', async () => {
      jest.mocked(useActivePlan).mockReturnValue({ data: [{ id: 1 }] } as unknown as ReturnType<typeof useActivePlan>);
      const view = await renderUi(<DailyGoalsScreen />);

      expect(view.getByTestId('goal-wird')).toBeOnTheScreen();
      expect(view.queryByTestId('goal-start-khatma')).toBeNull();
      await fireEvent(view.getByTestId('goal-wird'), 'valueChange', true);

      expect(saved().wird).toBe(true);
    });

    it('is a «ابدأ ختمة» row that opens the khatma, without a plan', async () => {
      const view = await renderUi(<DailyGoalsScreen />);

      expect(view.queryByTestId('goal-wird')).toBeNull();
      await fireEvent.press(view.getByRole('button', { name: 'ابدأ ختمة, وردك اليومي (الختمة)' }));

      expect(router.push).toHaveBeenCalledWith('/khatma');
    });
  });

  describe('the pages row', () => {
    /** The test IDs in the order they are drawn, from the host tree. */
    const drawnTestIds = (node: unknown): string[] => {
      if (node === null || typeof node !== 'object') {
        return [];
      }
      const element = node as { props?: { testID?: string }; children?: unknown[] };
      const own = element.props?.testID ? [element.props.testID] : [];
      return [...own, ...(element.children ?? []).flatMap((child) => drawnTestIds(child))];
    };

    it('is the first row of the goals card, above the wird row, and shows the saved value', async () => {
      jest.mocked(useActivePlan).mockReturnValue({ data: [{ id: 1 }] } as unknown as ReturnType<typeof useActivePlan>);
      storage.set(storageKeys.dailyGoals, JSON.stringify({ misbahaTarget: null, pagesTarget: 5, sessions: [], wird: false }));
      const view = await renderUi(<DailyGoalsScreen />);

      const ids = drawnTestIds(view.toJSON());
      expect(ids.indexOf('goal-pages-target')).toBeGreaterThan(-1);
      expect(ids.indexOf('goal-pages-target')).toBeLessThan(ids.indexOf('goal-wird'));
      expect(view.getByText('صفحات القراءة يوميًا')).toBeOnTheScreen();
      expect(view.getByTestId('goal-pages-target-value')).toHaveTextContent('٥');
    });

    it('saves the pages goal when + and − are pressed', async () => {
      storage.set(storageKeys.dailyGoals, JSON.stringify({ misbahaTarget: null, pagesTarget: 5, sessions: [], wird: false }));
      const view = await renderUi(<DailyGoalsScreen />);

      await fireEvent.press(view.getByRole('button', { name: 'زيادة' }));
      expect(saved().pagesTarget).toBe(6);
      expect(view.getByTestId('goal-pages-target-value')).toHaveTextContent('٦');

      await fireEvent.press(view.getByRole('button', { name: 'تقليل' }));
      await fireEvent.press(view.getByRole('button', { name: 'تقليل' }));
      expect(saved().pagesTarget).toBe(4);
    });

    it('saves the change with today’s date, so past days keep the goal they had', async () => {
      storage.set(storageKeys.dailyGoals, JSON.stringify({ misbahaTarget: null, pagesTarget: 1, sessions: [], wird: false }));
      const view = await renderUi(<DailyGoalsScreen />);

      await fireEvent.press(view.getByRole('button', { name: 'زيادة' }));
      await fireEvent.press(view.getByRole('button', { name: 'زيادة' }));

      expect(saved().pagesHistory).toEqual([{ from: toLocalDateString(new Date()), target: 3 }]);
    });

    it('clamps at 1 page: − is disabled and nothing is saved', async () => {
      const view = await renderUi(<DailyGoalsScreen />);

      expect(view.getByTestId('goal-pages-target-value')).toHaveTextContent('١');
      expect(view.getByRole('button', { name: 'تقليل' })).toBeDisabled();
      await fireEvent.press(view.getByRole('button', { name: 'تقليل' }));

      expect(saved().pagesTarget).toBe(1);
    });

    it('clamps at 604 pages: + is disabled and nothing is saved', async () => {
      storage.set(storageKeys.dailyGoals, JSON.stringify({ misbahaTarget: null, pagesTarget: 604, sessions: [], wird: false }));
      const view = await renderUi(<DailyGoalsScreen />);

      expect(view.getByRole('button', { name: 'زيادة' })).toBeDisabled();
      await fireEvent.press(view.getByRole('button', { name: 'زيادة' }));

      expect(saved().pagesTarget).toBe(604);
    });

    it('reads its label and buttons in English', async () => {
      const view = await renderUi(<DailyGoalsScreen />, { locale: 'en' });

      expect(view.getByText('Pages to read a day')).toBeOnTheScreen();
      await fireEvent.press(view.getByRole('button', { name: 'Increase' }));
      expect(saved().pagesTarget).toBe(2);
      expect(view.getByRole('button', { name: 'Decrease' })).toBeEnabled();
    });
  });

  it('saves a session when its switch is turned on, and forgets it when turned off', async () => {
    const view = await renderUi(<DailyGoalsScreen />);

    await fireEvent(view.getByTestId('goal-session-morning'), 'valueChange', true);
    expect(saved().sessions).toEqual(['morning']);

    await fireEvent(view.getByTestId('goal-session-morning'), 'valueChange', false);
    expect(saved().sessions).toEqual([]);
  });

  it('opens each session’s reminder sheet from its bell', async () => {
    const view = await renderUi(<DailyGoalsScreen />);

    await fireEvent.press(view.getByRole('button', { name: 'تذكير أذكار الصباح' }));
    expect(router.push).toHaveBeenLastCalledWith('/azkar/reminders?category=morning');

    await fireEvent.press(view.getByRole('button', { name: 'تذكير أذكار المساء' }));
    expect(router.push).toHaveBeenLastCalledWith('/azkar/reminders?category=evening');
    expect(saved().sessions).toEqual([]);
  });

  it('hides the Azkar sessions and their bells without Azkar content, and keeps the misbaha goal', async () => {
    jest.mocked(useAzkarAvailable).mockReturnValue(false);
    const view = await renderUi(<DailyGoalsScreen />);

    expect(view.queryByTestId('goal-session-morning')).toBeNull();
    expect(view.queryByRole('button', { name: 'تذكير أذكار الصباح' })).toBeNull();
    expect(view.getByTestId('goal-misbaha')).toBeOnTheScreen();
  });

  it('turns the misbaha goal on at 100, and steps it within its range', async () => {
    const view = await renderUi(<DailyGoalsScreen />);

    await fireEvent(view.getByTestId('goal-misbaha'), 'valueChange', true);
    expect(saved().misbahaTarget).toBe(100);
    expect(view.getByTestId('misbaha-target-stepper-value')).toHaveTextContent('١٠٠');

    await fireEvent.press(view.getByTestId('misbaha-target-stepper-increase'));
    expect(saved().misbahaTarget).toBe(101);

    await fireEvent.press(view.getByTestId('misbaha-target-stepper-decrease'));
    await fireEvent.press(view.getByTestId('misbaha-target-stepper-decrease'));
    expect(saved().misbahaTarget).toBe(99);
  });

  it('opens the misbaha screen from its row', async () => {
    const view = await renderUi(<DailyGoalsScreen />);

    await fireEvent.press(view.getByRole('button', { name: 'فتح المسبحة' }));

    expect(router.push).toHaveBeenCalledWith('/sibha');
  });

  it('shows the daily reading reminder row from Settings', async () => {
    const view = await renderUi(<DailyGoalsScreen />);

    expect(view.getByTestId('daily-reminder-row')).toBeOnTheScreen();
  });

  it('opens Salah from the prayer notifications row', async () => {
    const view = await renderUi(<DailyGoalsScreen />);

    await fireEvent.press(view.getByRole('button', { name: 'إشعارات الصلاة' }));

    expect(router.push).toHaveBeenCalledWith('/salah');
  });

  it('slides the sheet down from done, then leaves the route once', async () => {
    const view = await renderUi(<DailyGoalsScreen />);

    await fireEvent.press(view.getByRole('button', { name: 'تم' }));
    expect(router.back).not.toHaveBeenCalled();

    await act(async () => {
      jest.advanceTimersByTime(3000);
    });
    expect(router.back).toHaveBeenCalledTimes(1);
  });

  it('reads the session titles from the hook', async () => {
    const view = await renderUi(<DailyGoalsScreen />);

    expect(view.getByText('أذكار المساء')).toBeOnTheScreen();
    expect(useSessionCategoryProgress).toHaveBeenCalled();
  });

  it('reads its labels in English', async () => {
    jest.mocked(useActivePlan).mockReturnValue({ data: [] } as unknown as ReturnType<typeof useActivePlan>);
    const view = await renderUi(<DailyGoalsScreen />, { locale: 'en' });

    expect(view.getByRole('header', { name: 'My daily goals' })).toBeOnTheScreen();
    expect(view.getByRole('button', { name: 'Start a khatma, Daily wird (khatma)' })).toBeOnTheScreen();
    expect(view.getByRole('button', { name: 'Open misbaha' })).toBeOnTheScreen();
    expect(view.getByRole('button', { name: 'Prayer notifications' })).toBeOnTheScreen();
    expect(view.getByRole('button', { name: 'Reminder أذكار الصباح' })).toBeOnTheScreen();
  });
});
