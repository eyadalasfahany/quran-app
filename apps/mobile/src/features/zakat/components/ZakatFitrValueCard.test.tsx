import { fireEvent, screen } from '@testing-library/react-native';

import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { renderUi } from '../../../../jest/render-ui';

import { ZakatFitrValueCard } from './ZakatFitrValueCard';

describe('ZakatFitrValueCard', () => {
  it('shows the typed value, the unit and the currency chip', async () => {
    await renderUi(
      <ZakatFitrValueCard currency="EGP" onChangeText={jest.fn()} onOpenCurrency={jest.fn()} value="٥٠" />,
    );

    expect(screen.getByTestId('zakat-fitr-value')).toBeTruthy();
    expect(screen.getByTestId('zakat-fitr-value-input').props.value).toBe('٥٠');
    expect(screen.getByTestId('zakat-currency')).toHaveTextContent('ج.م · EGP');
    expect(screen.getByText('ج.م')).toBeTruthy();
  });

  it('names the source of the announced amount', async () => {
    await renderUi(
      <ZakatFitrValueCard currency="EGP" isAnnounced onChangeText={jest.fn()} onOpenCurrency={jest.fn()} value="٣٥" />,
    );

    expect(screen.getByText(/دار الإفتاء المصرية لعام ١٤٤٧هـ/)).toBeTruthy();
    expect(screen.queryByText(/^اختياري/)).toBeNull();
  });

  it('reports typed text', async () => {
    const onChangeText = jest.fn();
    await renderUi(<ZakatFitrValueCard currency="EGP" onChangeText={onChangeText} onOpenCurrency={jest.fn()} value="" />);

    fireEvent.changeText(screen.getByTestId('zakat-fitr-value-input'), '75');

    expect(onChangeText).toHaveBeenCalledWith('75');
  });

  it('opens the currency sheet from its chip', async () => {
    const onOpenCurrency = jest.fn();
    await renderUi(<ZakatFitrValueCard currency="SAR" onChangeText={jest.fn()} onOpenCurrency={onOpenCurrency} value="" />);

    fireEvent.press(screen.getByTestId('zakat-currency'));

    expect(onOpenCurrency).toHaveBeenCalledTimes(1);
  });

  it('reads in English with the code as the unit', async () => {
    await renderUi(<ZakatFitrValueCard currency="EGP" onChangeText={jest.fn()} onOpenCurrency={jest.fn()} value="" />, {
      locale: 'en',
    });

    expect(screen.getByTestId('zakat-currency')).toHaveTextContent('EGP · EGP');
    expect(screen.getAllByText('EGP').length).toBeGreaterThan(0);
  });

  it('uses theme tokens rather than raw colours', () => {
    expect(rawColorLiteralsInFeature('src/features/zakat/components/ZakatFitrValueCard.tsx')).toEqual([]);
  });
});
