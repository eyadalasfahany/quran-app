import { act, fireEvent, screen } from '@testing-library/react-native';

import { locales, renderUi } from '../../../../jest/render-ui';

import { ZakatGoldCard, type ZakatGoldRow } from './ZakatGoldCard';

const rows: ZakatGoldRow[] = [
  { karat: 24, grams: '١٠', worn: false, value: '٦٣٬٢٦٧ ج.م' },
  { karat: 21, grams: '١٠', worn: true, value: '٥٥٬٣٥٩ ج.م' },
  { karat: 18, grams: '', worn: false, value: null },
];

function card(overrides = {}) {
  return (
    <ZakatGoldCard
      onBlur={jest.fn()}
      onFocus={jest.fn()}
      onGrams={jest.fn()}
      onWorn={jest.fn()}
      rows={rows}
      total="١١٨٬٦٢٦ ج.م"
      {...overrides}
    />
  );
}

describe('ZakatGoldCard', () => {
  it('shows one grams field per karat, with the total and each value', async () => {
    await renderUi(card());
    expect(screen.getByLabelText('عيار ٢٤')).toBeTruthy();
    expect(screen.getByLabelText('عيار ٢١')).toBeTruthy();
    expect(screen.getByLabelText('عيار ١٨')).toBeTruthy();
    expect(screen.getByText('١١٨٬٦٢٦ ج.م')).toBeTruthy();
    expect(screen.getByText('≈ ٦٣٬٢٦٧ ج.م')).toBeTruthy();
  });

  it('reports grams typed for a karat', async () => {
    const onGrams = jest.fn();
    await renderUi(card({ onGrams }));
    await act(async () => { fireEvent.changeText(screen.getByTestId('zakat-gold-24'), '٥'); });
    expect(onGrams).toHaveBeenCalledWith(24, '٥');
  });

  it('reports the worn switch for a karat, and its state', async () => {
    const onWorn = jest.fn();
    await renderUi(card({ onWorn }));
    const switches = screen.getAllByRole('switch');
    expect(switches[1]?.props.value).toBe(true);
    await act(async () => { fireEvent(switches[0]!, 'valueChange', true); });
    expect(onWorn).toHaveBeenCalledWith(24, true);
  });

  it('reports focus and blur of a grams field', async () => {
    const onFocus = jest.fn();
    const onBlur = jest.fn();
    await renderUi(card({ onBlur, onFocus }));
    const field = screen.getByTestId('zakat-gold-21');
    await act(async () => {
      await act(async () => { fireEvent(field, 'focus'); });
      await act(async () => { fireEvent(field, 'blur'); });
    });
    expect(onFocus).toHaveBeenCalledWith('gold21');
    expect(onBlur).toHaveBeenCalled();
  });

  it('shows the madhhab note when given', async () => {
    await renderUi(card({ note: 'تجب الزكاة في الحلي الملبوس أيضًا. (ص١٨٢٨)' }));
    expect(screen.getByText('تجب الزكاة في الحلي الملبوس أيضًا. (ص١٨٢٨)')).toBeTruthy();
  });

  it.each(locales)('renders in %s', async (locale) => {
    await renderUi(card(), { locale });
    expect(screen.getByTestId('zakat-gold')).toBeTruthy();
  });
});
