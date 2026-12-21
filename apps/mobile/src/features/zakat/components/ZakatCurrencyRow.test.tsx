import { router } from 'expo-router';
import { act, fireEvent, screen } from '@testing-library/react-native';

import { storage, storageKeys } from '@/core/storage/mmkv';

import { renderUi } from '../../../../jest/render-ui';

import { ZakatCurrencyRow } from './ZakatCurrencyRow';

jest.mock('expo-router', () => ({ router: { back: jest.fn() } }));

describe('ZakatCurrencyRow', () => {
  beforeEach(() => {
    storage.remove(storageKeys.zakat.currency);
    jest.mocked(router.back).mockClear();
  });

  it('shows the currency name and code, checked (with its check mark) when chosen', async () => {
    await renderUi(<ZakatCurrencyRow code="SAR" selected />);
    const row = screen.getByRole('radio', { name: 'ريال سعودي · SAR' });
    expect(row.props.accessibilityState.checked).toBe(true);
  });

  it('is not checked when another currency is chosen', async () => {
    await renderUi(<ZakatCurrencyRow code="SAR" selected={false} />);
    expect(screen.getByRole('radio', { name: 'ريال سعودي · SAR' }).props.accessibilityState.checked).toBe(false);
  });

  it('saves the currency and goes back when pressed', async () => {
    await renderUi(<ZakatCurrencyRow code="SAR" selected={false} />);
    await act(async () => { fireEvent.press(screen.getByTestId('zakat-currency-SAR')); });
    expect(storage.getString(storageKeys.zakat.currency)).toBe('SAR');
    expect(router.back).toHaveBeenCalledTimes(1);
  });
});
