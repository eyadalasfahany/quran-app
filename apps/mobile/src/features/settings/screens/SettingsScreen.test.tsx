import { act, fireEvent } from '@testing-library/react-native';
import { router } from 'expo-router';
import { Dimensions } from 'react-native';

import { flatStyle, locales, renderUi } from '../../../../jest/render-ui';
import { featureComponentLiterals } from '../../../../jest/ui-source';

import { saveAppearance } from '@/core/theme';
import { useReaderSettings } from '@/features/reader/settings';

import { SettingsScreen } from './SettingsScreen';

jest.mock('react-native-safe-area-context', () => {
  const actual = jest.requireActual<typeof import('react-native-safe-area-context')>('react-native-safe-area-context');
  return {
    ...actual,
    useSafeAreaInsets: () => ({ bottom: 0, left: 0, right: 0, top: 0 }),
  };
});

jest.mock('expo-router', () => ({
  router: { back: jest.fn(), canGoBack: jest.fn(() => true), navigate: jest.fn(), push: jest.fn(), replace: jest.fn() },
}));

jest.mock('@/features/khatma/data', () => ({
  ...jest.requireActual<typeof import('@/features/khatma/data')>('@/features/khatma/data'),
  useActivePlans: () => ({ data: [] }),
  useActivePlanLogs: () => ({ data: [] }),
}));

jest.mock('@/features/audio/settings', () => ({
  useAudioSettings: jest.fn((selector: (s: { wifiOnlyDownloads: boolean }) => unknown) =>
    selector({ wifiOnlyDownloads: false }),
  ),
  setWifiOnlyDownloads: jest.fn(),
}));

jest.mock('@/features/downloads/hooks/useStorageTotals', () => ({
  useStorageTotals: () => ({
    audioBytes: 0,
    fontBytes: 0,
    tafsirBytes: 0,
    totalBytes: 12_582_912, // 12 MB
    loading: false,
  }),
}));

describe('SettingsScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders the settings title and all section headers in Arabic', async () => {
    const view = await renderUi(<SettingsScreen />);

    expect(view.getByRole('header', { name: 'الإعدادات' })).toBeOnTheScreen();
    expect(view.getByRole('header', { name: 'اللغة' })).toBeOnTheScreen();
    expect(view.getByRole('header', { name: 'القراءة' })).toBeOnTheScreen();
    expect(view.getByRole('header', { name: 'الاستماع' })).toBeOnTheScreen();
    expect(view.getByRole('header', { name: 'الورد والتذكير' })).toBeOnTheScreen();
    expect(view.getByRole('header', { name: 'إشعارات الصلاة' })).toBeOnTheScreen();
    expect(view.getByRole('header', { name: 'عن التطبيق' })).toBeOnTheScreen();
    expect(view.queryByText('تسجيل الدخول')).toBeNull();
  });

  it('calls router.back from the header back button', async () => {
    const view = await renderUi(<SettingsScreen />);

    fireEvent.press(view.getByTestId('settings-back'));

    expect(router.back).toHaveBeenCalledTimes(1);
  });

  it('sums up the saved reading mode and appearance on the appearance row, and follows a change', async () => {
    useReaderSettings.getState().setMode('focus');
    saveAppearance('light');
    const view = await renderUi(<SettingsScreen />);

    expect(view.getByTestId('reading-appearance-row')).toHaveTextContent('تركيز · فاتح', { exact: false });
    await act(async () => {
      saveAppearance('dark');
    });
    expect(view.getByTestId('reading-appearance-row')).toHaveTextContent('تركيز · داكن', { exact: false });
    saveAppearance('automatic');
  });

  it('opens reader settings from the appearance row', async () => {
    const view = await renderUi(<SettingsScreen />);

    fireEvent.press(view.getByTestId('reading-appearance-row'));

    expect(router.push).toHaveBeenCalledWith('/reader-settings');
  });

  it('shows the suggest-an-idea row and opens the sheet from it', async () => {
    const view = await renderUi(<SettingsScreen />);

    expect(view.getByTestId('settings-suggest-entry')).toBeOnTheScreen();
    fireEvent.press(view.getByRole('button', { name: 'اقترح فكرة, شاركنا فكرة لتحسين طيبة' }));

    expect(router.push).toHaveBeenCalledWith('/settings/suggest');
  });

  it('opens sources from the about section', async () => {
    const view = await renderUi(<SettingsScreen />);

    fireEvent.press(view.getByTestId('about-sources-row'));

    expect(router.push).toHaveBeenCalledWith('/settings/sources');
  });

  it('opens widgets help from the widgets row', async () => {
    const view = await renderUi(<SettingsScreen />);

    fireEvent.press(view.getByTestId('widgets-entry'));

    expect(router.push).toHaveBeenCalledWith('/settings/widgets');
  });

  it('navigates to listen from the default reciter row', async () => {
    const view = await renderUi(<SettingsScreen />);

    fireEvent.press(view.getByTestId('listening-reciter-row'));

    expect(router.navigate).toHaveBeenCalledWith('/listen');
  });

  it('opens downloads screen from the downloads row', async () => {
    const view = await renderUi(<SettingsScreen />);

    fireEvent.press(view.getByTestId('listening-downloads-row'));

    expect(router.push).toHaveBeenCalledWith('/settings/downloads');
  });

  it('shows the live storage total in the downloads row trailing', async () => {
    const view = await renderUi(<SettingsScreen />);

    // 12_582_912 bytes = 12 MB; formatted as Arabic-Indic in ar locale
    expect(view.getByText('١٢ م.ب')).toBeOnTheScreen();
  });

  it('renders the daily reminder row', async () => {
    const view = await renderUi(<SettingsScreen />);

    expect(view.getByTestId('daily-reminder-toggle-row')).toBeOnTheScreen();
  });

  it.each(locales)('renders the screen title in %s', async (locale) => {
    const view = await renderUi(<SettingsScreen />, { locale });

    const expectedTitle = locale === 'en' ? 'Settings' : 'الإعدادات';
    expect(view.getByRole('header', { name: expectedTitle })).toBeOnTheScreen();
  });

  describe('on a wide window', () => {
    afterEach(() => {
      Dimensions.set({
        screen: { fontScale: 1, height: 1334, scale: 1, width: 750 },
        window: { fontScale: 1, height: 1334, scale: 1, width: 750 },
      });
    });

    it('caps the rows in a 720 pt column centred on a 1366 pt window, so they do not stretch', async () => {
      Dimensions.set({
        screen: { fontScale: 1, height: 1024, scale: 1, width: 1366 },
        window: { fontScale: 1, height: 1024, scale: 1, width: 1366 },
      });
      const view = await renderUi(<SettingsScreen />);

      expect(flatStyle(view.getByTestId('settings-column').props.style)).toMatchObject({ alignSelf: 'center', maxWidth: 720 });
    });

    it('keeps the 16 pt gutter the rows had on a phone', async () => {
      const view = await renderUi(<SettingsScreen />);

      expect(flatStyle(view.getByTestId('settings-column').props.style)).toMatchObject({ paddingHorizontal: 16 });
    });
  });

  it('has no raw colour literals', () => {
    expect(featureComponentLiterals('features/settings/screens/SettingsScreen.tsx')).toEqual([]);
  });
});
