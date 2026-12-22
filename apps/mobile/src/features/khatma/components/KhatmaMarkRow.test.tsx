import { fireEvent } from '@testing-library/react-native';

import { locales, renderUi } from '../../../../jest/render-ui';
import { featureComponentLiterals } from '../../../../jest/ui-source';

import { KhatmaMarkRow } from './KhatmaMarkRow';

describe('KhatmaMarkRow', () => {
  it.each(locales)('shows the name and position as one button label, and presses (%s)', async (locale) => {
    const onPress = jest.fn();
    const view = await renderUi(
      <KhatmaMarkRow icon={{ android: 'menu_book', ios: 'book' }} onPress={onPress} subtitle="sub" testID="row" title="name" />,
      { locale },
    );

    expect(view.getByText('name')).toBeOnTheScreen();
    expect(view.getByText('sub')).toBeOnTheScreen();
    const button = view.getByRole('button', { name: locale === 'ar' ? 'name، sub' : 'name, sub' });
    fireEvent.press(button);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('has no raw colour literals', () => {
    expect(featureComponentLiterals('features/khatma/components/KhatmaMarkRow.tsx')).toEqual([]);
  });
});
