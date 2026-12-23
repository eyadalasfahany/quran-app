import { act, fireEvent, screen, within } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import * as Haptics from 'expo-haptics';
import { useFocusEffect } from 'expo-router';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { renderUi } from '../../../../jest/render-ui';
import { sharedFlexDirection } from '../../../../jest/layout-tree';
import { resetWindowSize, setWindowSize } from '../../../../jest/window-size';
import { storage, storageKeys } from '@/core/storage/mmkv';

import { ZakatScreen } from './ZakatScreen';

jest.mock('@/features/rewards/recording/buffer', () => ({
  deferActivity: jest.fn(),
  reportActivity: jest.fn(),
  subscribeActivity: jest.fn(),
}));

jest.mock('expo-haptics', () => ({ selectionAsync: jest.fn(() => Promise.resolve()) }));
jest.mock('expo-router', () => ({ router: { back: jest.fn(), push: jest.fn() }, useFocusEffect: jest.fn(), useIsFocused: () => true }));
jest.mock('@/features/zakat/hooks/useZakatPrices', () => ({
  useZakatPrices: () => ({ prices: null, status: 'none', offline: true, refresh: jest.fn() }),
}));
jest.mock('@/core/db/user/open', () => ({
  openUserDb: () => ({ executor: {} }),
}));
jest.mock('@/features/zakat/data/zakat-date-repository', () => ({
  readZakatDate: jest.fn(() => Promise.resolve(null)),
  saveZakatDate: jest.fn(() => Promise.resolve()),
  clearZakatDate: jest.fn(() => Promise.resolve()),
}));
jest.mock('@/features/zakat/reminders/zakat-reminder-service', () => ({
  syncZakatReminder: jest.fn(() => Promise.resolve()),
}));

const metrics = { frame: { height: 844, width: 390, x: 0, y: 0 }, insets: { bottom: 34, left: 0, right: 0, top: 59 } };

function renderScreen() {
  return renderUi(
    <SafeAreaProvider initialMetrics={metrics}>
      <ZakatScreen />
    </SafeAreaProvider>,
  );
}

describe('ZakatScreen', () => {
  beforeEach(() => {
    storage.remove(storageKeys.zakat.madhhab);
    storage.remove(storageKeys.zakat.currency);
    jest.mocked(Haptics.selectionAsync).mockClear();
  });

  afterEach(() => {
    resetWindowSize();
  });

  it('asks for a madhhab first, with no notice and no summary', async () => {
    await renderScreen();
    expect(screen.getByText('حاسبة الزكاة')).toBeTruthy();
    expect(screen.getByText('اختر مذهبك أولًا لتظهر الأرقام، فلكلّ مذهب طريقته في احتساب الزكاة.')).toBeTruthy();
    expect(screen.queryByTestId('zakat-madhhab-notice')).toBeNull();
    expect(screen.queryByTestId('zakat-summary')).toBeNull();
  });

  it('shows the notice, the hawl question and the summary once a madhhab is picked, and remembers it', async () => {
    await renderScreen();
    await act(async () => {
      fireEvent.press(screen.getByRole('tab', { name: 'حنفي' }));
    });
    expect(screen.getByTestId('zakat-madhhab-notice')).toBeTruthy();
    expect(screen.getByTestId('zakat-hawl')).toBeTruthy();
    expect(screen.getByTestId('zakat-summary')).toBeTruthy();
    expect(storage.getString(storageKeys.zakat.madhhab)).toBe('hanafi');
  });

  it('shows the save card after a madhhab is picked', async () => {
    await renderScreen();
    expect(screen.queryByTestId('zakat-save')).toBeNull();
    await act(async () => {
      fireEvent.press(screen.getByRole('tab', { name: 'حنفي' }));
    });
    expect(screen.getByTestId('zakat-save')).toBeTruthy();
  });

  it('keeps no figure in the summary until the price is known, and asks for it', async () => {
    await renderScreen();
    await act(async () => {
      fireEvent.press(screen.getByRole('tab', { name: 'مالكي' }));
    });
    expect(screen.getByText('يلزم السعر')).toBeTruthy();
  });

  it.each([
    ['مالكي', true],
    ['الإفتاء المصرية', true],
    ['حنفي', false],
  ])('shows the trader choice for %s only when its trade-goods rule splits traders', async (tab, shown) => {
    await renderScreen();
    await act(async () => {
      fireEvent.press(screen.getByRole('tab', { name: tab }));
    });
    if (shown) {
      expect(screen.getByTestId('zakat-goods-trader')).toBeTruthy();
    } else {
      expect(screen.queryByTestId('zakat-goods-trader')).toBeNull();
    }
  });

  it('shows the Egyptian nisab as 85 g of 21-karat gold', async () => {
    await renderScreen();
    await act(async () => {
      fireEvent.press(screen.getByRole('tab', { name: 'الإفتاء المصرية' }));
    });
    expect(screen.getByText('٨٥ غرامًا ذهب عيار ٢١')).toBeTruthy();
  });

  it('re-reads the saved currency when the screen regains focus', async () => {
    await renderScreen();
    await act(async () => {
      fireEvent.press(screen.getByRole('tab', { name: 'حنفي' }));
    });
    expect(screen.getByText(/EGP/)).toBeTruthy();
    storage.set(storageKeys.zakat.currency, 'SAR');
    const onFocus = jest.mocked(useFocusEffect).mock.calls.at(-1)?.[0];
    await act(async () => { onFocus?.(); });
    expect(within(screen.getByTestId('zakat-currency')).getByText(/SAR/)).toBeTruthy();
  });

  it('pads the scroll content above the bottom system bar', async () => {
    await renderScreen();
    expect(StyleSheet.flatten(screen.getByTestId('zakat-scroll').props.contentContainerStyle).paddingBottom).toBe(34 + 24);
  });

  it('draws one scrolling column on an expanded iPad window: the summary once, and no row around the cards', async () => {
    setWindowSize(1194, 834);
    await renderScreen();
    await act(async () => {
      fireEvent.press(screen.getByRole('tab', { name: 'حنفي' }));
    });
    const summaries = screen.getAllByTestId('zakat-summary');
    expect(summaries).toHaveLength(1);
    // The block that holds the cards and the summary must stack them (no flex row).
    expect(sharedFlexDirection(summaries[0], screen.getByTestId('zakat-cash'))).not.toBe('row');
  });

  it('keeps the result bar mounted while focus moves between fields', async () => {
    await renderScreen();
    await act(async () => {
      fireEvent.press(screen.getByRole('tab', { name: 'حنفي' }));
    });
    const visibleBar = () =>
      StyleSheet.flatten(screen.getByTestId('zakat-result-bar', { includeHiddenElements: true }).props.style).display;
    const cash = screen.getByTestId('zakat-cash-cash');
    const goods = screen.getByTestId('zakat-goods-tradeGoods');

    await act(async () => { fireEvent(cash, 'focus'); });
    expect(visibleBar()).toBe('flex');
    expect(StyleSheet.flatten(screen.getByTestId('zakat-result-bar').props.style).paddingBottom).toBe(34 + 16);
    await act(async () => { fireEvent(cash, 'blur'); });
    expect(visibleBar()).toBe('none');
    await act(async () => { fireEvent(goods, 'focus'); });
    expect(visibleBar()).toBe('flex');
  });
});

