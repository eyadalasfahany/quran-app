import { fireEvent } from '@testing-library/react-native';

import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { renderUi } from '../../../../jest/render-ui';
import { ZakatCurrencyChip } from './ZakatCurrencyChip';

describe('ZakatCurrencyChip', () => {
  it('shows the unit and the code in Arabic', async () => {
    const view = await renderUi(<ZakatCurrencyChip currency="EGP" onPress={jest.fn()} />);

    expect(view.getByTestId('zakat-currency')).toHaveTextContent('ج.م · EGP');
  });

  it('shows the code as the unit in English', async () => {
    const view = await renderUi(<ZakatCurrencyChip currency="EGP" onPress={jest.fn()} />, { locale: 'en' });

    expect(view.getByTestId('zakat-currency')).toHaveTextContent('EGP · EGP');
  });

  it('calls onPress when pressed', async () => {
    const onPress = jest.fn();
    const view = await renderUi(<ZakatCurrencyChip currency="SAR" onPress={onPress} />);

    await fireEvent.press(view.getByTestId('zakat-currency'));

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('takes a custom test id', async () => {
    const view = await renderUi(<ZakatCurrencyChip currency="SAR" onPress={jest.fn()} testID="other-chip" />);

    expect(view.getByTestId('other-chip')).toBeOnTheScreen();
  });

  it('uses theme tokens rather than raw colours', () => {
    expect(rawColorLiteralsInFeature('src/features/zakat/components/ZakatCurrencyChip.tsx')).toEqual([]);
  });
});
