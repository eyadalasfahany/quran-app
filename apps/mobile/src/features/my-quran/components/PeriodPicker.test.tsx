import { fireEvent } from '@testing-library/react-native';

import { locales, renderUi } from '../../../../jest/render-ui';
import { PeriodPicker } from './PeriodPicker';

describe('PeriodPicker', () => {
  it.each(locales)('offers week, month, year and all (%s)', async (locale) => {
    const view = await renderUi(<PeriodPicker onChange={jest.fn()} value="week" />, { locale });
    const labels = locale === 'ar' ? ['أسبوع', 'شهر', 'عام', 'الكل'] : ['Week', 'Month', 'Year', 'All'];
    for (const label of labels) {
      expect(view.getByRole('tab', { name: label })).toBeOnTheScreen();
    }
  });

  it('reports the period picked', async () => {
    const onChange = jest.fn();
    const view = await renderUi(<PeriodPicker onChange={onChange} value="week" />);
    fireEvent.press(view.getByRole('tab', { name: 'شهر' }));
    expect(onChange).toHaveBeenCalledWith('month');
  });
});
