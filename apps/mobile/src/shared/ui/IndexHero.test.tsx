import { act, fireEvent, screen } from '@testing-library/react-native';
import { Text } from 'react-native';

import { flatStyle, renderUi } from '../../../jest/render-ui';
import { rawColorLiterals } from '../../../jest/ui-source';

import { indexCalmScene, indexCalmSceneDark } from './art/index-v2-art';

import { archContentShift, IndexHero, indexSceneHeight, splitIndexScene } from './IndexHero';

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ bottom: 0, left: 0, right: 0, top: 59 }),
}));

describe('IndexHero', () => {
  it.each([
    ['ar', 'الفهرس', '١١٤ سورة'],
    ['en', 'Index', '114 surahs'],
  ] as const)('shows the title as a header and the surah count in %s', async (locale, title, count) => {
    const view = await renderUi(<IndexHero caption={count} title={title} />, { locale });

    expect(view.getByRole('header', { name: title })).toBeOnTheScreen();
    expect(view.getByText(count)).toBeOnTheScreen();
  });

  it('draws a back button on pushed screens and calls onBack', async () => {
    const onBack = jest.fn();
    const view = await renderUi(<IndexHero onBack={onBack} />);

    await fireEvent.press(view.getByTestId('index-hero-back'));

    expect(onBack).toHaveBeenCalledTimes(1);
    expect(view.queryByRole('header')).toBeNull();
  });

  it('places the last-read slot when given, and nothing otherwise', async () => {
    const withSlot = await renderUi(<IndexHero lastRead={<Text>slot</Text>} />);
    expect(withSlot.getByText('slot')).toBeOnTheScreen();
    await act(async () => withSlot.unmount());

    const without = await renderUi(<IndexHero />);
    expect(without.queryByText('slot')).toBeNull();
  });

  it.each([
    ['iPhone 17', 390, 844, 480],
    ['large phone', 440, 956, 542],
    ['iPad portrait', 834, 1194, 716],
    ['iPad landscape', 1194, 834, 500],
    ['laptop window', 1440, 900, 540],
    ['short window', 1000, 400, 480],
  ])('sizes the scene for %s (%i × %i) at %i pt, so the list shows on wide windows', (_name, width, height, expected) => {
    expect(indexSceneHeight(width, height)).toBe(expected);
  });

  it('keeps the text in the middle of the arch as the arch grows', () => {
    // iPhone 17: the frame's own place.
    expect(archContentShift(480, 67, 59)).toBe(0);
    // iPad portrait: the arch is 1.49 times the frame's, under a shorter status bar.
    const shift = archContentShift(716, 67, 24);
    const middle = 24 + 52 + 67 + shift + 100;
    expect(middle / 716).toBeCloseTo(266 / 480, 2);
  });

  it('keeps a taller text block (150) in the middle of the arch as it grows', () => {
    // The frame's middle with the taller block, scaled to the iPad scene; the block's top is the same as above.
    expect(archContentShift(480, 67, 59, 150)).toBe(0);
    const shift = archContentShift(716, 67, 24, 150);
    const middle = 24 + 52 + 67 + shift + 150;
    expect(middle).toBeCloseTo((716 / 480) * (47 + 52 + 67 + 150), 0);
  });

  it('shows the trailing controls at the end of the top row', async () => {
    const view = await renderUi(<IndexHero title="الفهرس" trailing={<Text>control</Text>} />);

    expect(view.getByText('control')).toBeOnTheScreen();
    expect(view.getByRole('header', { name: 'الفهرس' }).props.numberOfLines).toBe(1);
  });

  it('keeps the title unclipped when there are no trailing controls', async () => {
    const view = await renderUi(<IndexHero title="الفهرس" />);

    expect(view.getByRole('header', { name: 'الفهرس' }).props.numberOfLines).toBeUndefined();
  });

  it('gives the title the free space beside a back button and trailing controls', async () => {
    const view = await renderUi(<IndexHero onBack={jest.fn()} title="الفهرس" trailing={<Text>control</Text>} />);
    const title = view.getByRole('header', { name: 'الفهرس' });

    expect(flatStyle(title.props.style)).toMatchObject({ flex: 1, marginStart: 8, minWidth: 0 });
  });

  it.each([
    ['light', indexCalmScene],
    ['dark', indexCalmSceneDark],
  ])('splits the %s scene into the arch and the backdrop without losing a path', (_name, xml) => {
    const count = (svg: string) => (svg.match(/<path /g) ?? []).length;
    const { arch, backdrop } = splitIndexScene(xml);

    expect(count(arch)).toBe(4);
    expect(count(arch) + count(backdrop)).toBe(count(xml));
    expect(backdrop).toContain('<defs>');
    expect(arch).toContain('<defs>');
  });

  it('uses no raw colour values', () => {
    expect(rawColorLiterals('IndexHero.tsx')).toEqual([]);
  });

  it('widens the top row to the column under it', async () => {
    const view = await renderUi(<IndexHero rowMaxWidth={960} title="الفهرس" />);
    expect(view.getByTestId('index-hero-top-row')).toHaveStyle({ maxWidth: 960 });
  });
});

describe('IndexHero leading control', () => {
  it('draws a page control at the start of the top row, in place of the back button', async () => {
    await renderUi(<IndexHero leading={<Text testID="room-close">close</Text>} onBack={jest.fn()} />);
    expect(screen.getByTestId('room-close')).toBeTruthy();
    expect(screen.queryByTestId('index-hero-back')).toBeNull();
  });
});
