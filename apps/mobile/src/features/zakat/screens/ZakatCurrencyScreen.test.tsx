import { screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { storage, storageKeys } from '@/core/storage/mmkv';

import { renderUi } from '../../../../jest/render-ui';
import { CURRENCIES } from '../data/madhhab-view';

import { ZakatCurrencyScreen } from './ZakatCurrencyScreen';

jest.mock('expo-router', () => ({ router: { back: jest.fn() }, useIsFocused: () => true }));

describe('ZakatCurrencyScreen', () => {
  beforeEach(() => {
    storage.set(storageKeys.zakat.currency, 'SAR');
  });

  it('lists every currency with the saved one selected', async () => {
    const metrics = { frame: { height: 844, width: 390, x: 0, y: 0 }, insets: { bottom: 34, left: 0, right: 0, top: 59 } };
    await renderUi(
      <SafeAreaProvider initialMetrics={metrics}>
        <ZakatCurrencyScreen />
      </SafeAreaProvider>,
    );
    expect(screen.getAllByRole('radio')).toHaveLength(CURRENCIES.length);
    expect(screen.getByRole('radio', { name: 'ريال سعودي · SAR' }).props.accessibilityState.checked).toBe(true);
    expect(screen.getByTestId('zakat-currency-group')).toBeTruthy();
  });
});
