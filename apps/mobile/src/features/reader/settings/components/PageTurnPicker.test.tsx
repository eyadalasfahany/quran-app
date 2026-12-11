import { fireEvent } from '@testing-library/react-native';

import { locales, renderUi } from '../../../../../jest/render-ui';
import { PageTurnPicker } from './PageTurnPicker';

describe('PageTurnPicker', () => {
  it('does not call onApply until Apply, only when draft differs', async () => {
    const onApply = jest.fn();
    const view = await renderUi(<PageTurnPicker onApply={onApply} value="vertical" />);
    expect(view.getByTestId('reader-page-turn-picker-apply').props.accessibilityState?.disabled).toBe(true);

    await fireEvent.press(view.getByTestId('reader-page-turn-picker-horizontal'));
    expect(onApply).not.toHaveBeenCalled();
    expect(view.getByTestId('reader-page-turn-picker-apply').props.accessibilityState?.disabled).toBe(false);

    await fireEvent.press(view.getByTestId('reader-page-turn-picker-apply'));
    expect(onApply).toHaveBeenCalledWith('horizontal');
  });

  it.each(locales)('labels Apply in %s', async (locale) => {
    const view = await renderUi(<PageTurnPicker onApply={() => undefined} value="vertical" />, { locale });
    expect(view.getByText(locale === 'ar' ? 'تطبيق' : 'Apply')).toBeOnTheScreen();
  });

  it('starts with Apply disabled when draft matches the saved value', async () => {
    const view = await renderUi(<PageTurnPicker key="horizontal" onApply={() => undefined} value="horizontal" />);
    expect(view.getByTestId('reader-page-turn-picker-apply').props.accessibilityState?.disabled).toBe(true);
  });
});