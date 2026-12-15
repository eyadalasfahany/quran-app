import { fireEvent } from '@testing-library/react-native';

import { locales, renderUi } from '../../../../jest/render-ui';
import { featureComponentLiterals } from '../../../../jest/ui-source';

import { NameActions } from './NameActions';

describe('NameActions', () => {
  it('calls bookmark and share', async () => {
    const onFavouritePress = jest.fn();
    const onSharePress = jest.fn();
    const view = await renderUi(<NameActions isFavourite={false} onFavouritePress={onFavouritePress} onSharePress={onSharePress} />);

    await fireEvent.press(view.getByRole('button', { name: 'مفضلة' }));
    await fireEvent.press(view.getByRole('button', { name: 'مشاركة' }));
    expect(onFavouritePress).toHaveBeenCalledTimes(1);
    expect(onSharePress).toHaveBeenCalledTimes(1);
  });

  it.each(locales)('names the saved state in %s', async (locale) => {
    const view = await renderUi(<NameActions isFavourite onFavouritePress={jest.fn()} onSharePress={jest.fn()} />, { locale });
    expect(view.getByTestId('name-actions-favourite')).toBeOnTheScreen();
  });

  it('uses no raw colour values', () => {
    expect(featureComponentLiterals('features/names/components/NameActions.tsx')).toEqual([]);
  });
});
