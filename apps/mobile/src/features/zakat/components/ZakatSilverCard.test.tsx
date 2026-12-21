import { act, fireEvent, screen } from '@testing-library/react-native';

import { locales, renderUi } from '../../../../jest/render-ui';

import { ZakatSilverCard } from './ZakatSilverCard';

function card(overrides = {}) {
  return (
    <ZakatSilverCard
      grams="١٠٠"
      onBlur={jest.fn()}
      onFocus={jest.fn()}
      onGrams={jest.fn()}
      onWorn={jest.fn()}
      total="٧٬٤١٦ ج.م"
      worn={false}
      {...overrides}
    />
  );
}

describe('ZakatSilverCard', () => {
  it('shows the grams field, the total and the worn switch', async () => {
    await renderUi(card());
    expect(screen.getByLabelText('وزن الفضة')).toBeTruthy();
    expect(screen.getByText('٧٬٤١٦ ج.م')).toBeTruthy();
    expect(screen.getByRole('switch').props.value).toBe(false);
  });

  it('reports typed grams and a switched worn state', async () => {
    const onGrams = jest.fn();
    const onWorn = jest.fn();
    await renderUi(card({ onGrams, onWorn }));
    await act(async () => { fireEvent.changeText(screen.getByTestId('zakat-silver-grams'), '٢٠'); });
    await act(async () => { fireEvent(screen.getByRole('switch'), 'valueChange', true); });
    expect(onGrams).toHaveBeenCalledWith('٢٠');
    expect(onWorn).toHaveBeenCalledWith(true);
  });

  it.each(locales)('renders in %s', async (locale) => {
    await renderUi(card(), { locale });
    expect(screen.getByTestId('zakat-silver')).toBeTruthy();
  });
});
