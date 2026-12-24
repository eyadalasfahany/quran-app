import { fireEvent } from '@testing-library/react-native';
import { Text } from 'react-native';

import { renderUi } from '../../../../jest/render-ui';
import { featureComponentLiterals } from '../../../../jest/ui-source';

import { indexCalmScene, indexCalmSceneDark } from '../art/index-v2-art';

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
    withSlot.unmount();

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
    expect(featureComponentLiterals('features/library/components/IndexHero.tsx')).toEqual([]);
  });
});
