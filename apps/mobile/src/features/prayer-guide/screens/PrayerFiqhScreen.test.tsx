import { screen } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';

import { PrayerFiqhScreen } from './PrayerFiqhScreen';

jest.mock('./PrayerFiqhPanel', () => ({
  PrayerFiqhPanel: () => null,
}));

jest.mock('expo-router', () => ({
  router: { back: jest.fn(), canGoBack: jest.fn(() => true), push: jest.fn(), replace: jest.fn() },
}));

jest.mock('react-native-safe-area-context', () => {
  const actual = jest.requireActual<typeof import('react-native-safe-area-context')>('react-native-safe-area-context');
  return { ...actual, useSafeAreaInsets: () => ({ bottom: 0, left: 0, right: 0, top: 0 }) };
});

describe('PrayerFiqhScreen', () => {
  it('shows the fiqh screen title', async () => {
    await renderUi(<PrayerFiqhScreen />);
    expect(screen.getByTestId('screen-prayer-fiqh')).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'أحكام الصلاة' })).toBeOnTheScreen();
  });
});