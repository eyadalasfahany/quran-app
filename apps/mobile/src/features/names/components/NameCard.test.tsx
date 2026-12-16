import { fireEvent } from '@testing-library/react-native';

import { locales, renderUi } from '../../../../jest/render-ui';
import { featureComponentLiterals } from '../../../../jest/ui-source';

import { NameCard } from './NameCard';

const item = { isFavourite: false, nameAr: 'الرَّحْمَنُ', nameSlug: 'name-02', position: 2 };

describe('NameCard', () => {
  it('shows the name as stored with its number badge, and opens on press', async () => {
    const onPress = jest.fn();
    const view = await renderUi(<NameCard item={item} onFavouritePress={jest.fn()} onPress={onPress} testID="card" />);

    expect(view.getByText('الرَّحْمَنُ')).toBeOnTheScreen();
    expect(view.getByText('٢', { includeHiddenElements: true })).toBeTruthy();
    await fireEvent.press(view.getByRole('button', { name: 'الاسم 2' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it.each([
    [false, 'مفضلة'],
    [true, 'إزالة من المفضلة'],
  ] as const)('toggles the bookmark (favourite %s)', async (isFavourite, label) => {
    const onFavouritePress = jest.fn();
    const view = await renderUi(<NameCard item={{ ...item, isFavourite }} onFavouritePress={onFavouritePress} onPress={jest.fn()} testID="card" />);

    await fireEvent.press(view.getByRole('button', { name: label }));
    expect(onFavouritePress).toHaveBeenCalledTimes(1);
  });

  it.each(locales)('renders in %s', async (locale) => {
    const view = await renderUi(<NameCard item={item} onFavouritePress={jest.fn()} onPress={jest.fn()} />, { locale });
    expect(view.getByText('الرَّحْمَنُ')).toBeOnTheScreen();
  });

  it('uses no raw colour values', () => {
    expect(featureComponentLiterals('features/names/components/NameCard.tsx')).toEqual([]);
  });
});
