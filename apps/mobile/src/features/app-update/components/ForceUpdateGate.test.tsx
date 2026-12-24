import { act, fireEvent } from '@testing-library/react-native';
import * as Updates from 'expo-updates';
import { I18nManager, Linking } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { flatStyle, locales, renderUi } from '../../../../jest/render-ui';
import { MODAL_SETTLE_MS, useModalPresence } from '@/core/layout/open-modals';
import { ThemeProvider } from '@/core/theme';
import { useAppPopupStore } from '@/features/whats-new/store';

import { useForceUpdate } from '../use-force-update';

import { ForceUpdateGate } from './ForceUpdateGate';

jest.mock('../use-force-update', () => ({
  useForceUpdate: jest.fn(() => null),
}));

jest.mock('react-native-reanimated', () => {
  const actual = jest.requireActual<typeof import('react-native-reanimated')>('react-native-reanimated');
  // The mock is an ES module, so the default import (Animated) resolves.
  return {
    ...actual,
    __esModule: true,
    default: actual.default,
    useReducedMotion: jest.fn(() => false),
  };
});

const mockLiquidGlass = jest.fn(() => false);

jest.mock('expo-glass-effect', () => ({
  ...jest.requireActual('expo-glass-effect'),
  isLiquidGlassAvailable: () => mockLiquidGlass(),
}));

const mockUseForceUpdate = useForceUpdate as unknown as jest.Mock;
const mockReduceMotion = useReducedMotion as unknown as jest.Mock;
const mockReloadAsync = Updates.reloadAsync as jest.MockedFunction<typeof Updates.reloadAsync>;

// The card fades in, so until its animation ends it is hidden to the query, as a dialog is mid-open on a device.
const SHOWN = { includeHiddenElements: true } as const;
const STORE_UPDATE = { kind: 'store', storeUrl: 'https://apps.apple.com/app/id6828097265' } as const;
const OTA_UPDATE = { kind: 'ota' } as const;

const copy = {
  ar: { action: 'تحديث الآن', message: 'صدر إصدار جديد من طيبة. حدّث التطبيق للمتابعة.', title: 'يلزم تحديث التطبيق' },
  en: {
    action: 'Update now',
    message: 'A new version of Taybah is available. Update the app to continue.',
    title: 'Update required',
  },
} as const;

const otaCopy = {
  ar: {
    action: 'إعادة التشغيل',
    message: 'نُزِّل تحديث جديد لطيبة. أعد تشغيل التطبيق للمتابعة.',
    title: 'تحديث جديد جاهز',
  },
  en: {
    action: 'Restart',
    message: 'A new update for Taybah has downloaded. Restart the app to continue.',
    title: 'Update ready',
  },
} as const;

/** A sheet open over the app when the update arrives. */
function OpenSheet() {
  useModalPresence(true);
  return null;
}

describe('ForceUpdateGate', () => {
  let openURL: jest.SpyInstance;

  beforeEach(() => {
    mockUseForceUpdate.mockReturnValue(null);
    mockReduceMotion.mockReturnValue(false);
    mockLiquidGlass.mockReturnValue(false);
    mockReloadAsync.mockReset().mockResolvedValue(undefined);
    openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    // Linking.openURL is already a mock in the React Native jest setup, so restoring it keeps its earlier calls.
    openURL.mockClear();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('renders nothing when no update is required', async () => {
    const view = await renderUi(<ForceUpdateGate />, { locale: 'en' });

    expect(view.queryByText('Update required', SHOWN)).toBeNull();
    expect(view.queryByTestId('force-update-dialog', SHOWN)).toBeNull();
  });

  it('shows the dialog when a store update is required', async () => {
    mockUseForceUpdate.mockReturnValue(STORE_UPDATE);
    const view = await renderUi(<ForceUpdateGate />, { locale: 'en' });

    expect(view.getByTestId('force-update-dialog-title', SHOWN)).toBeOnTheScreen();
    expect(view.getByText('Update required', SHOWN)).toBeOnTheScreen();
    expect(view.getByText(copy.en.message, SHOWN)).toBeOnTheScreen();
  });

  it('tells the pop-up store whether it is visible, so «What\'s new» waits', async () => {
    mockUseForceUpdate.mockReturnValue(STORE_UPDATE);
    const view = await renderUi(<ForceUpdateGate />, { locale: 'en' });
    expect(useAppPopupStore.getState().forceUpdateVisible).toBe(true);

    mockUseForceUpdate.mockReturnValue(null);
    await act(async () => {
      await view.rerender(<ForceUpdateGate />);
    });
    expect(useAppPopupStore.getState().forceUpdateVisible).toBe(false);
  });

  it('shows a single action and no cancel button', async () => {
    mockUseForceUpdate.mockReturnValue(STORE_UPDATE);
    const view = await renderUi(<ForceUpdateGate />, { locale: 'en' });

    expect(view.getAllByRole('button', SHOWN)).toHaveLength(1);
    expect(view.getByRole('button', { name: 'Update now', ...SHOWN })).toBeOnTheScreen();
    expect(view.queryByTestId('force-update-dialog-cancel', SHOWN)).toBeNull();
  });

  it('opens the store link when the action is pressed', async () => {
    mockUseForceUpdate.mockReturnValue(STORE_UPDATE);
    const view = await renderUi(<ForceUpdateGate />, { locale: 'en' });

    fireEvent.press(view.getByRole('button', { name: 'Update now', ...SHOWN }));

    expect(openURL).toHaveBeenCalledWith(STORE_UPDATE.storeUrl);
    expect(mockReloadAsync).not.toHaveBeenCalled();
  });

  it('neither closes nor opens anything when the scrim is pressed', async () => {
    mockUseForceUpdate.mockReturnValue(STORE_UPDATE);
    const view = await renderUi(<ForceUpdateGate />, { locale: 'en' });

    fireEvent.press(view.getByTestId('force-update-dialog-scrim', SHOWN));

    expect(openURL).not.toHaveBeenCalled();
    expect(view.getByText('Update required', SHOWN)).toBeOnTheScreen();
  });

  it('neither closes nor opens anything on Android back', async () => {
    mockUseForceUpdate.mockReturnValue(STORE_UPDATE);
    const view = await renderUi(<ForceUpdateGate />, { locale: 'en' });

    fireEvent(view.getByTestId('force-update-dialog'), 'requestClose');

    expect(openURL).not.toHaveBeenCalled();
    expect(view.getByText('Update required', SHOWN)).toBeOnTheScreen();
  });

  it.each(locales)('renders the title, message and action in %s', async (locale) => {
    mockUseForceUpdate.mockReturnValue(STORE_UPDATE);
    const view = await renderUi(<ForceUpdateGate />, { locale });

    expect(view.getByText(copy[locale].title, SHOWN)).toBeOnTheScreen();
    expect(view.getByText(copy[locale].message, SHOWN)).toBeOnTheScreen();
    expect(view.getByRole('button', { name: copy[locale].action, ...SHOWN })).toBeOnTheScreen();
  });

  it.each(locales)('marks the title as a header and the card as a modal in %s', async (locale) => {
    mockUseForceUpdate.mockReturnValue(STORE_UPDATE);
    const view = await renderUi(<ForceUpdateGate />, { locale });

    expect(view.getByRole('header', { name: copy[locale].title, ...SHOWN })).toBeOnTheScreen();
    expect(view.getByTestId('force-update-dialog-card', SHOWN).props.accessibilityViewIsModal).toBe(true);
  });

  it('keeps the action at least 44 pt high', async () => {
    mockUseForceUpdate.mockReturnValue(STORE_UPDATE);
    const view = await renderUi(<ForceUpdateGate />, { locale: 'en' });

    expect(flatStyle(view.getByRole('button', { name: 'Update now', ...SHOWN }).props.style).minHeight).toBe(48);
  });

  describe('when an OTA update has downloaded', () => {
    it('shows the restart copy instead of the store copy', async () => {
      mockUseForceUpdate.mockReturnValue(OTA_UPDATE);
      const view = await renderUi(<ForceUpdateGate />, { locale: 'en' });

      expect(view.getByText(otaCopy.en.title, SHOWN)).toBeOnTheScreen();
      expect(view.getByText(otaCopy.en.message, SHOWN)).toBeOnTheScreen();
      expect(view.getByRole('button', { name: otaCopy.en.action, ...SHOWN })).toBeOnTheScreen();
      expect(view.queryByText('Update required', SHOWN)).toBeNull();
    });

    it('reloads the app into the update when the action is pressed, and does not open the store', async () => {
      mockUseForceUpdate.mockReturnValue(OTA_UPDATE);
      const view = await renderUi(<ForceUpdateGate />, { locale: 'en' });

      fireEvent.press(view.getByRole('button', { name: 'Restart', ...SHOWN }));

      expect(mockReloadAsync).toHaveBeenCalledTimes(1);
      expect(openURL).not.toHaveBeenCalled();
    });

    it('has no cancel button, so the restart dialog offers one action only', async () => {
      mockUseForceUpdate.mockReturnValue(OTA_UPDATE);
      const view = await renderUi(<ForceUpdateGate />, { locale: 'en' });

      expect(view.getAllByRole('button', SHOWN)).toHaveLength(1);
      expect(view.queryByTestId('force-update-dialog-cancel', SHOWN)).toBeNull();
    });

    it('neither reloads nor closes when the scrim is pressed', async () => {
      mockUseForceUpdate.mockReturnValue(OTA_UPDATE);
      const view = await renderUi(<ForceUpdateGate />, { locale: 'en' });

      fireEvent.press(view.getByTestId('force-update-dialog-scrim', SHOWN));

      expect(mockReloadAsync).not.toHaveBeenCalled();
      expect(view.getByText(otaCopy.en.title, SHOWN)).toBeOnTheScreen();
    });

    it('neither reloads nor closes on Android back', async () => {
      mockUseForceUpdate.mockReturnValue(OTA_UPDATE);
      const view = await renderUi(<ForceUpdateGate />, { locale: 'en' });

      fireEvent(view.getByTestId('force-update-dialog'), 'requestClose');

      expect(mockReloadAsync).not.toHaveBeenCalled();
      expect(view.getByText(otaCopy.en.title, SHOWN)).toBeOnTheScreen();
    });

    it.each(locales)('renders the restart title, message and action in %s', async (locale) => {
      mockUseForceUpdate.mockReturnValue(OTA_UPDATE);
      const view = await renderUi(<ForceUpdateGate />, { locale });

      expect(view.getByRole('header', { name: otaCopy[locale].title, ...SHOWN })).toBeOnTheScreen();
      expect(view.getByText(otaCopy[locale].message, SHOWN)).toBeOnTheScreen();
      expect(view.getByRole('button', { name: otaCopy[locale].action, ...SHOWN })).toBeOnTheScreen();
    });

    it.each(locales)('lays the restart dialog out for direction %s', async (locale) => {
      mockUseForceUpdate.mockReturnValue(OTA_UPDATE);
      await renderUi(<ForceUpdateGate />, { locale });

      expect(I18nManager.isRTL).toBe(locale === 'ar');
    });
  });

  it('waits for an open sheet, then opens and stays open', async () => {
    const withSheet = (open: boolean) => (
      <ThemeProvider name="light">
        {open ? <OpenSheet /> : null}
        <ForceUpdateGate />
      </ThemeProvider>
    );
    const settle = () => act(async () => new Promise((resolve) => setTimeout(resolve, MODAL_SETTLE_MS + 50)));
    // The sheet is up before the update arrives.
    mockUseForceUpdate.mockReturnValue(null);
    const view = await renderUi(withSheet(true));
    mockUseForceUpdate.mockReturnValue(OTA_UPDATE);
    await view.rerender(withSheet(true));
    await settle();
    expect(view.queryByTestId('force-update-dialog', SHOWN)).toBeNull();

    await view.rerender(withSheet(false));
    await settle();
    expect(view.getByTestId('force-update-dialog', SHOWN)).toBeTruthy();
    await settle();
    expect(view.getByTestId('force-update-dialog', SHOWN)).toBeTruthy();
  });
});
