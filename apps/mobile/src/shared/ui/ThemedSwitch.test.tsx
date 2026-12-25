import { fireEvent } from '@testing-library/react-native';

import { locales, renderUi } from '../../../jest/render-ui';

import { ThemedSwitch } from './ThemedSwitch';

describe('ThemedSwitch', () => {
  it.each(locales)('is a named switch that gives its new value (%s)', async (locale) => {
    const onValueChange = jest.fn();
    const view = await renderUi(<ThemedSwitch label="القرآن" onValueChange={onValueChange} value />, { locale });
    const control = view.getByRole('switch', { name: 'القرآن' });
    expect(control.props.accessibilityState).toEqual({ checked: true });
    await fireEvent(control, 'valueChange', false);
    expect(onValueChange).toHaveBeenCalledWith(false);
  });
});
