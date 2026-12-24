import { fireEvent } from '@testing-library/react-native';

import { flatStyle, locales, renderUi } from '../../../jest/render-ui';
import { rawColorLiterals } from '../../../jest/ui-source';

import { themes } from '@/core/theme';

import { ReaderPager } from './ReaderPager';

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ bottom: 20, left: 0, right: 0, top: 59 }),
}));

const props = { hasNext: true, hasPrevious: true, nextLabel: 'التالي', onNext: jest.fn(), onPrevious: jest.fn(), position: '٣ من ١٠', previousLabel: 'السابق' };

describe('ReaderPager', () => {
  it('shows the previous button, the position and the next pill', async () => {
    const view = await renderUi(<ReaderPager {...props} />);

    expect(view.getByRole('button', { name: 'السابق' })).toBeOnTheScreen();
    expect(view.getByText('٣ من ١٠')).toBeOnTheScreen();
    expect(view.getByRole('button', { name: 'التالي' })).toBeOnTheScreen();
  });

  it('calls onPrevious and onNext from their buttons', async () => {
    const onPrevious = jest.fn();
    const onNext = jest.fn();
    const view = await renderUi(<ReaderPager {...props} onNext={onNext} onPrevious={onPrevious} />);

    await fireEvent.press(view.getByRole('button', { name: 'السابق' }));
    await fireEvent.press(view.getByRole('button', { name: 'التالي' }));

    expect(onPrevious).toHaveBeenCalledTimes(1);
    expect(onNext).toHaveBeenCalledTimes(1);
  });

  it('disables the previous button on the first and the next on the last', async () => {
    const view = await renderUi(<ReaderPager {...props} hasNext={false} hasPrevious={false} />);

    expect(view.getByRole('button', { name: 'السابق' })).toBeDisabled();
    expect(view.getByRole('button', { name: 'التالي' })).toBeDisabled();
  });

  it('reads the position label when one is given', async () => {
    const view = await renderUi(<ReaderPager {...props} positionLabel="الثالث من عشرة" />);

    expect(view.getByTestId('reader-pager-position').props.accessibilityLabel).toBe('الثالث من عشرة');
  });

  it.each(locales)('renders in %s', async (locale) => {
    const view = await renderUi(<ReaderPager {...props} nextLabel="Next" previousLabel="Previous" position="3 of 10" />, { locale });

    expect(view.getByRole('button', { name: 'Previous' })).toBeOnTheScreen();
    expect(view.getByRole('button', { name: 'Next' })).toBeOnTheScreen();
  });

  it.each([
    ['light', themes.light.colors.brandSurface],
    ['dark', themes.dark.colors.goldInk],
  ] as const)('fills the next pill brand in light and gold in dark (%s)', async (theme, fill) => {
    const view = await renderUi(<ReaderPager {...props} />, { theme });

    expect(flatStyle(view.getByTestId('reader-pager-next').props.style)).toMatchObject({ backgroundColor: fill });
  });

  it('keeps the next pill filling the rest of the row', async () => {
    const view = await renderUi(<ReaderPager {...props} />);

    expect(flatStyle(view.getByTestId('reader-pager-next').props.style)).toMatchObject({ alignSelf: 'stretch' });
  });

  it('uses no raw colour values', () => {
    expect(rawColorLiterals('ReaderPager.tsx')).toEqual([]);
  });

  it('draws no position when the header says it', async () => {
    const view = await renderUi(
      <ReaderPager hasNext hasPrevious nextLabel="التالي" onNext={jest.fn()} onPrevious={jest.fn()} previousLabel="السابق" />,
    );

    expect(view.queryByTestId('reader-pager-position')).toBeNull();
    expect(view.getByTestId('reader-pager-next')).toBeOnTheScreen();
  });
});
