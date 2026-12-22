import { fireEvent } from '@testing-library/react-native';

import { locales, renderUi } from '../../../../jest/render-ui';
import { MetricChips } from './MetricChips';

describe('MetricChips', () => {
  it.each(locales)('offers the four metrics and marks the selected one (%s)', async (locale) => {
    const view = await renderUi(<MetricChips onChange={jest.fn()} value="pages" />, { locale });
    expect(view.getAllByRole('radio')).toHaveLength(4);
    expect(view.getByTestId('metric-chips-pages').props.accessibilityState).toEqual({ checked: true });
  });

  it('reports the metric pressed', async () => {
    const onChange = jest.fn();
    const view = await renderUi(<MetricChips onChange={onChange} value="pages" />);
    fireEvent.press(view.getByTestId('metric-chips-tasbih'));
    expect(onChange).toHaveBeenCalledWith('tasbih');
  });
});
