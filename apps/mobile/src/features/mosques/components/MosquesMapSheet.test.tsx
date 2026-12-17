import { act, fireEvent, screen } from '@testing-library/react-native';
import { Linking, Platform } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { locales, renderUi } from '../../../../jest/render-ui';

import { MosquesMapSheet } from './MosquesMapSheet';

jest.mock('react-native-reanimated', () => {
  const actual = jest.requireActual<typeof import('react-native-reanimated')>('react-native-reanimated');
  return { __esModule: true, ...actual, default: actual.default, useReducedMotion: jest.fn(() => false) };
});

jest.mock('react-native-safe-area-context', () => {
  const actual = jest.requireActual<typeof import('react-native-safe-area-context')>('react-native-safe-area-context');
  return { ...actual, useSafeAreaInsets: () => ({ bottom: 34, left: 0, right: 0, top: 47 }) };
});

jest.mock('expo-router', () => ({
  router: { back: jest.fn(), push: jest.fn() },
  useIsFocused: jest.fn(() => true),
}));

const mosque = { distanceM: 107, id: '1', lat: 30.059, lng: 31.492, name: 'مسجد بلال بن رباح' };
const second = { distanceM: 614, id: '2', lat: 30.061, lng: 31.498, name: 'Al Hedaya' };

describe('MosquesMapSheet', () => {
  const originalOs = Platform.OS;

  beforeEach(() => {
    Platform.OS = 'ios';
    jest.mocked(useReducedMotion).mockReturnValue(false);
    jest.spyOn(Linking, 'canOpenURL').mockResolvedValue(true);
    jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined as never);
  });

  afterEach(() => {
    Platform.OS = originalOs;
    jest.useRealTimers();
  });

  it.each(locales)('shows the name and the distance in %s', async (locale) => {
    await renderUi(<MosquesMapSheet mosque={mosque} mosques={[mosque]} onClose={jest.fn()} />, { locale });

    expect(screen.getByRole('header')).toHaveTextContent('مسجد بلال بن رباح');
    expect(screen.getByText(locale === 'ar' ? 'على بعد ١٠٧ م' : '107 m away')).toBeOnTheScreen();
    expect(await screen.findByTestId('mosques-sheet-apple')).toBeOnTheScreen();
    expect(screen.getByTestId('mosques-sheet-google')).toBeOnTheScreen();
  });

  it.each(locales)('lists every mosque when opened from the count in %s', async (locale) => {
    await renderUi(<MosquesMapSheet mosque={null} mosques={[mosque, second]} onClose={jest.fn()} />, { locale });

    expect(screen.getByRole('header')).toHaveTextContent(locale === 'ar' ? '٢ مساجد قريبة' : '2 nearby mosques');
    expect(screen.getByTestId('mosques-sheet-list')).toBeOnTheScreen();
    expect(screen.getByText('مسجد بلال بن رباح')).toBeOnTheScreen();
    expect(screen.getByTestId('mosques-sheet-row-1-glyph', { includeHiddenElements: true })).toBeOnTheScreen();
    expect(screen.getByText('Al Hedaya')).toBeOnTheScreen();

    await fireEvent.press(screen.getByTestId('mosques-sheet-row-2'));
    expect(screen.getByRole('header')).toHaveTextContent('Al Hedaya');
    expect(await screen.findByTestId('mosques-sheet-apple')).toBeOnTheScreen();

    await fireEvent.press(screen.getByTestId('mosques-sheet-back'));
    expect(screen.getByTestId('mosques-sheet-row-1')).toBeOnTheScreen();
  });

  it('hides Google Maps on Android when that app cannot open', async () => {
    Platform.OS = 'android';
    jest.mocked(Linking.canOpenURL).mockResolvedValue(false);
    await renderUi(<MosquesMapSheet mosque={mosque} mosques={[mosque]} onClose={jest.fn()} />);

    expect(screen.queryByTestId('mosques-sheet-apple')).toBeNull();
    expect(screen.queryByTestId('mosques-sheet-google')).toBeNull();
  });

  it('uses the unnamed label when the source has no name', async () => {
    await renderUi(<MosquesMapSheet mosque={{ ...mosque, name: null }} mosques={[mosque]} onClose={jest.fn()} />);

    expect(screen.getByRole('header')).toHaveTextContent('مسجد');
  });

  it('slides away before telling the screen to close', async () => {
    const onClose = jest.fn();
    await renderUi(<MosquesMapSheet mosque={mosque} mosques={[mosque]} onClose={onClose} />);

    jest.useFakeTimers();
    try {
      await fireEvent.press(screen.getByTestId('sheet-backdrop', { includeHiddenElements: true }));
      await act(async () => {
        jest.advanceTimersByTime(3000);
      });
    } finally {
      jest.useRealTimers();
    }
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
