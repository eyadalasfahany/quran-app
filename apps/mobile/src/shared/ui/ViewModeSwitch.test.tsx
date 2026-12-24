import { fireEvent } from '@testing-library/react-native';

import { locales, renderUi } from '../../../jest/render-ui';
import { rawColorLiterals } from '../../../jest/ui-source';

import { ViewModeSwitch } from './ViewModeSwitch';

const labels = {
  ar: { grid: 'شبكة', list: 'قائمة', label: 'طريقة العرض' },
  en: { grid: 'Grid', list: 'List', label: 'View' },
} as const;

describe('ViewModeSwitch', () => {
  it.each(locales)('offers grid and list in %s', async (locale) => {
    const view = await renderUi(<ViewModeSwitch mode="grid" onChange={jest.fn()} />, { locale });

    expect(view.getByRole('tab', { name: labels[locale].grid })).toBeOnTheScreen();
    expect(view.getByRole('tab', { name: labels[locale].list })).toBeOnTheScreen();
    expect(view.getByLabelText(labels[locale].label)).toBeOnTheScreen();
  });

  it('calls onChange with the segment pressed, and not for the selected one', async () => {
    const onChange = jest.fn();
    const view = await renderUi(<ViewModeSwitch mode="grid" onChange={onChange} />, { locale: 'en' });

    await fireEvent.press(view.getByRole('tab', { name: 'List' }));
    await fireEvent.press(view.getByRole('tab', { name: 'Grid' }));

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith('list');
  });

  it('marks the saved mode as selected', async () => {
    const view = await renderUi(<ViewModeSwitch mode="list" onChange={jest.fn()} />, { locale: 'en' });

    expect(view.getByRole('tab', { name: 'List' }).props.accessibilityState).toMatchObject({ selected: true });
    expect(view.getByRole('tab', { name: 'Grid' }).props.accessibilityState).toMatchObject({ selected: false });
  });

  it('takes a testID for the caller', async () => {
    const view = await renderUi(<ViewModeSwitch mode="grid" onChange={jest.fn()} testID="names-view-switch" />);

    expect(view.getByTestId('names-view-switch')).toBeOnTheScreen();
  });

  it('uses no raw colour values', () => {
    expect(rawColorLiterals('ViewModeSwitch.tsx')).toEqual([]);
  });
});
