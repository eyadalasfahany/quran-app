import { fireEvent } from '@testing-library/react-native';

import { flatStyle, locales, renderUi } from '../../../jest/render-ui';
import { rawColorLiterals } from '../../../jest/ui-source';

import { themes } from '@/core/theme';

import { SearchPill } from './SearchPill';

describe('SearchPill', () => {
  it('is one button named by its label, and opens on a tap', async () => {
    const onPress = jest.fn();
    const view = await renderUi(<SearchPill label="ابحث في الأذكار" onPress={onPress} />);

    await fireEvent.press(view.getByRole('button', { name: 'ابحث في الأذكار' }));

    expect(onPress).toHaveBeenCalledTimes(1);
    expect(view.getByText('ابحث في الأذكار')).toBeOnTheScreen();
  });

  it('is a full-width pill at least 48 pt tall with the hairline border', async () => {
    const view = await renderUi(<SearchPill label="بحث" onPress={jest.fn()} />);
    const style = flatStyle(view.getByTestId('search-pill').props.style);

    expect(style).toMatchObject({ alignSelf: 'stretch', flexDirection: 'row', gap: 12, minHeight: 48, paddingHorizontal: 18 });
    expect(style.borderRadius).toBeGreaterThan(0);
  });

  it('takes a testID for the caller', async () => {
    const view = await renderUi(<SearchPill label="بحث" onPress={jest.fn()} testID="names-search" />);

    expect(view.getByTestId('names-search')).toBeOnTheScreen();
  });

  it.each(locales)('renders in %s', async (locale) => {
    const view = await renderUi(<SearchPill label="Search" onPress={jest.fn()} />, { locale });

    expect(view.getByRole('button', { name: 'Search' })).toBeOnTheScreen();
  });

  it.each([
    ['light', themes.light.colors.surfaceRaised],
    ['dark', themes.dark.colors.surfaceRaised],
  ] as const)('sits on the raised surface in %s', async (theme, surface) => {
    const view = await renderUi(<SearchPill label="بحث" onPress={jest.fn()} />, { theme });

    expect(flatStyle(view.getByTestId('search-pill').props.style)).toMatchObject({ backgroundColor: surface });
  });

  it('uses no raw colour values', () => {
    expect(rawColorLiterals('SearchPill.tsx')).toEqual([]);
  });
});
