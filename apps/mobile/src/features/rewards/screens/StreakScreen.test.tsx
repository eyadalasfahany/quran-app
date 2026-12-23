import { act, fireEvent } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { renderUi } from '../../../../jest/render-ui';
import * as pauses from '../data/pauses';
import * as store from '../state/rewards-store';
import type { StreakMonth } from '../state/contract';

import { fixtureStreaks } from './__fixtures__/view-fixtures';
import { StreakScreen } from './StreakScreen';

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), back: jest.fn(), replace: jest.fn() }),
}));

jest.mock('react-native-safe-area-context', () => ({
  ...jest.requireActual('react-native-safe-area-context'),
  useSafeAreaInsets: () => ({ top: 59, right: 0, bottom: 0, left: 0 }),
}));


function month(year: number, monthNumber: number, states: [string, 'read' | 'missed'][]): StreakMonth {
  return { year, month: monthNumber, states: new Map(states) };
}

describe('StreakScreen', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('shows the number, the three numbers, the calendar and the share button', async () => {
    jest.spyOn(store, 'useStreaks').mockReturnValue(fixtureStreaks);
    jest.spyOn(store, 'useStreakMonth').mockReturnValue(month(2026, 12, [['2026-12-05', 'read']]));
    const screen = await renderUi(<StreakScreen initial="reading" />);
    expect(screen.getByTestId('streak-hero')).toBeTruthy();
    expect(screen.getByTestId('streak-calendar')).toBeTruthy();
    expect(screen.getByTestId('streak-share')).toBeTruthy();
  });

  it('starts under the status bar', async () => {
    jest.spyOn(store, 'useStreaks').mockReturnValue(fixtureStreaks);
    jest.spyOn(store, 'useStreakMonth').mockReturnValue(null);
    const screen = await renderUi(<StreakScreen initial="reading" />);
    expect(StyleSheet.flatten(screen.getByTestId('streak-scroll').props.contentContainerStyle).paddingTop).toBeGreaterThan(59);
  });

  it('keeps to the centred reading column on an iPad', async () => {
    jest.spyOn(store, 'useStreaks').mockReturnValue(fixtureStreaks);
    jest.spyOn(store, 'useStreakMonth').mockReturnValue(null);
    const screen = await renderUi(<StreakScreen initial="reading" />);
    expect(StyleSheet.flatten(screen.getByTestId('streak-scroll').props.contentContainerStyle)).toMatchObject({ alignSelf: 'center', maxWidth: 720 });
  });

  it('switches between the reading and the Azkar streak', async () => {
    jest.spyOn(store, 'useStreaks').mockReturnValue(fixtureStreaks);
    jest.spyOn(store, 'useStreakMonth').mockReturnValue(null);
    const screen = await renderUi(<StreakScreen initial="reading" />);
    await act(async () => {
      fireEvent.press(screen.getByRole('tab', { name: 'الأذكار' }));
    });
    expect(screen.getByRole('tab', { name: 'الأذكار' }).props.accessibilityState).toMatchObject({ selected: true });
  });

  it('starts an excuse of the chosen length and reports a refused start that needs a page first', async () => {
    jest.spyOn(store, 'useStreaks').mockReturnValue(fixtureStreaks);
    jest.spyOn(store, 'useStreakMonth').mockReturnValue(null);
    const start = jest.spyOn(pauses, 'startPause').mockReturnValue({ ok: false, reason: 'needs_reading' });
    const screen = await renderUi(<StreakScreen initial="reading" />);
    await act(async () => {
      fireEvent.press(screen.getByTestId('pause-row'));
    });
    await act(async () => {
      fireEvent.press(screen.getByRole('radio', { name: '٢' }));
    });
    await act(async () => {
      fireEvent.press(screen.getByTestId('pause-start'));
    });
    expect(start).toHaveBeenCalledWith(expect.any(String), 2, expect.any(Array));
    expect(screen.getByText('اقرأ صفحة أولًا، ثم يمكنك بدء عذر جديد.')).toBeTruthy();
  });

  it('shows the end of a running excuse with a button to end it', async () => {
    jest.spyOn(store, 'useStreaks').mockReturnValue({ ...fixtureStreaks, activePause: { from: '2026-12-22', to: '2026-12-24' } });
    jest.spyOn(store, 'useStreakMonth').mockReturnValue(null);
    const end = jest.spyOn(pauses, 'endPause').mockImplementation(() => undefined);
    const screen = await renderUi(<StreakScreen initial="reading" />);
    await act(async () => {
      fireEvent.press(screen.getByTestId('pause-end'));
    });
    expect(end).toHaveBeenCalledTimes(1);
  });

  it('renders the Azkar streak in English', async () => {
    jest.spyOn(store, 'useStreaks').mockReturnValue(fixtureStreaks);
    jest.spyOn(store, 'useStreakMonth').mockReturnValue(null);
    const screen = await renderUi(<StreakScreen initial="azkar" />, { locale: 'en' });
    expect(screen.getByTestId('streak-hero')).toBeTruthy();
  });
});
