import { fireEvent } from '@testing-library/react-native';

import { locales, renderUi } from '../../../../../jest/render-ui';
import { PageTurnPicker } from './PageTurnPicker';

describe('PageTurnPicker', () => {
  it('applies a card as soon as it is tapped', async () => {
    const onChange = jest.fn();
    const view = await renderUi(<PageTurnPicker onChange={onChange} value="vertical" />);
    await fireEvent.press(view.getByTestId('reader-page-turn-picker-horizontal'));
    expect(onChange).toHaveBeenCalledWith('horizontal');
    expect(view.queryByTestId('reader-page-turn-picker-apply')).toBeNull();
  });

  it.each(locales)('marks the saved value as checked in %s', async (locale) => {
    const view = await renderUi(<PageTurnPicker onChange={() => undefined} value="horizontal" />, { locale });
    expect(view.getByTestId('reader-page-turn-picker')).toHaveProp('accessibilityRole', 'radiogroup');
    expect(view.getByTestId('reader-page-turn-picker-horizontal').props.accessibilityState?.checked).toBe(true);
    expect(view.getByTestId('reader-page-turn-picker-vertical').props.accessibilityState?.checked).toBe(false);
  });
});
