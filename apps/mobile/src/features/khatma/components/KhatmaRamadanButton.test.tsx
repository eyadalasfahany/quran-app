import { fireEvent } from '@testing-library/react-native';

import { featureComponentLiterals } from '../../../../jest/ui-source';
import { locales, renderUi } from '../../../../jest/render-ui';

import { KhatmaRamadanButton } from './KhatmaRamadanButton';

describe('KhatmaRamadanButton', () => {
  it.each(locales)('is a button labelled with the Ramadan action (%s)', async (locale) => {
    const view = await renderUi(<KhatmaRamadanButton onPress={jest.fn()} />, { locale });

    expect(view.getByRole('button', { name: locale === 'ar' ? 'استخدم مواعيد رمضان' : 'Use Ramadan dates' })).toBeOnTheScreen();
  });

  it('calls onPress when tapped', async () => {
    const onPress = jest.fn();
    const view = await renderUi(<KhatmaRamadanButton onPress={onPress} testID="ramadan" />);

    await fireEvent.press(view.getByTestId('ramadan'));

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('has no raw colour literals', () => {
    expect(featureComponentLiterals('features/khatma/components/KhatmaRamadanButton.tsx')).toEqual([]);
  });
});
