import { fireEvent } from '@testing-library/react-native';

import { flatStyle, locales, renderUi } from '../../../../jest/render-ui';
import { featureComponentLiterals } from '../../../../jest/ui-source';
import { themes } from '@/core/theme';

import { NamePager } from './NamePager';

describe('NamePager', () => {
  it('moves to the previous and next name', async () => {
    const onPrevious = jest.fn();
    const onNext = jest.fn();
    const view = await renderUi(<NamePager hasNext hasPrevious onNext={onNext} onPrevious={onPrevious} />);

    await fireEvent.press(view.getByRole('button', { name: 'السابق' }));
    await fireEvent.press(view.getByRole('button', { name: 'التالي' }));
    expect(onPrevious).toHaveBeenCalledTimes(1);
    expect(onNext).toHaveBeenCalledTimes(1);
  });

  it('leaves out a missing neighbour', async () => {
    const view = await renderUi(<NamePager hasNext={false} hasPrevious onNext={jest.fn()} onPrevious={jest.fn()} />);
    expect(view.queryByTestId('name-pager-next')).toBeNull();
  });

  it.each([
    ['light', themes.light.colors.brandSurface],
    ['dark', themes.dark.colors.goldInk],
  ] as const)('fills «التالي» brand in light and gold in dark (%s)', async (theme, fill) => {
    const view = await renderUi(<NamePager hasNext hasPrevious onNext={jest.fn()} onPrevious={jest.fn()} />, { theme });
    expect(flatStyle(view.getByTestId('name-pager-next').props.style)).toMatchObject({ backgroundColor: fill });
  });

  it.each(locales)('renders in %s', async (locale) => {
    const view = await renderUi(<NamePager hasNext hasPrevious onNext={jest.fn()} onPrevious={jest.fn()} />, { locale });
    expect(view.getByTestId('name-pager-previous')).toBeOnTheScreen();
  });

  it('uses no raw colour values', () => {
    expect(featureComponentLiterals('features/names/components/NamePager.tsx')).toEqual([]);
  });
});
