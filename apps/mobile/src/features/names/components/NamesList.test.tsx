import { fireEvent } from '@testing-library/react-native';

import { locales, renderUi } from '../../../../jest/render-ui';
import { featureComponentLiterals } from '../../../../jest/ui-source';

import { NamesList } from './NamesList';

const item = { isFavourite: false, nameAr: 'الرَّحْمَنُ', nameSlug: 'name-02', position: 2 };

describe('NamesList', () => {
  it('lists each name as a card row and opens it', async () => {
    const onOpen = jest.fn();
    const view = await renderUi(<NamesList items={[item]} onFavouritePress={jest.fn()} onOpen={onOpen} />);

    await fireEvent.press(view.getByTestId('names-list-item-2'));
    expect(onOpen).toHaveBeenCalledWith('name-02');
  });

  it('toggles the bookmark at the end of the row', async () => {
    const onFavouritePress = jest.fn();
    const view = await renderUi(<NamesList items={[item]} onFavouritePress={onFavouritePress} onOpen={jest.fn()} />);

    await fireEvent.press(view.getByTestId('names-list-item-2-favourite'));
    expect(onFavouritePress).toHaveBeenCalledWith('name-02');
  });

  it.each(locales)('renders in %s', async (locale) => {
    const view = await renderUi(<NamesList items={[item]} onFavouritePress={jest.fn()} onOpen={jest.fn()} />, { locale });
    expect(view.getByText('الرَّحْمَنُ')).toBeOnTheScreen();
  });

  it('uses no raw colour values', () => {
    expect(featureComponentLiterals('features/names/components/NamesList.tsx')).toEqual([]);
  });
});
