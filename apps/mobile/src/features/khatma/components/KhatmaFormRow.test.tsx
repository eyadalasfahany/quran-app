import { fireEvent } from '@testing-library/react-native';

import { featureComponentLiterals } from '../../../../jest/ui-source';
import { locales, renderUi } from '../../../../jest/render-ui';

import { KhatmaFormRow } from './KhatmaFormRow';

describe('KhatmaFormRow', () => {
  it.each(locales)('shows the label and value as one button (%s)', async (locale) => {
    const view = await renderUi(<KhatmaFormRow label="Label" onPress={jest.fn()} value="Value" />, { locale });

    expect(view.getByRole('button', { name: /Label.*Value/ })).toBeOnTheScreen();
    expect(view.getByText('Label')).toBeOnTheScreen();
    expect(view.getByText('Value')).toBeOnTheScreen();
  });

  it('calls onPress when enabled', async () => {
    const onPress = jest.fn();
    const view = await renderUi(<KhatmaFormRow label="Label" onPress={onPress} testID="row" value="Value" />);

    await fireEvent.press(view.getByTestId('row'));

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('is disabled and does not respond when locked', async () => {
    const onPress = jest.fn();
    const view = await renderUi(<KhatmaFormRow disabled label="Label" onPress={onPress} testID="row" value="Value" />);

    expect(view.getByRole('button').props.accessibilityState).toMatchObject({ disabled: true });
    await fireEvent.press(view.getByTestId('row'));

    expect(onPress).not.toHaveBeenCalled();
  });

  it('has no raw colour literals', () => {
    expect(featureComponentLiterals('features/khatma/components/KhatmaFormRow.tsx')).toEqual([]);
  });
});
