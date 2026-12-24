import { flatStyle, renderUi } from '../../../../jest/render-ui';
import { featureComponentLiterals } from '../../../../jest/ui-source';
import { resetWindowSize, setWindowSize } from '../../../../jest/window-size';
import { themes } from '@/core/theme';

import { NameHero } from './NameHero';

describe('NameHero', () => {
  it.each([
    ['ar', 'الاسم ٢'],
    ['en', 'Name 2'],
  ] as const)('shows the eyebrow and the name as a header (%s)', async (locale, eyebrow) => {
    const view = await renderUi(<NameHero nameAr="الرَّحْمَنُ" position={2} />, { locale });

    expect(view.getByText(eyebrow)).toBeOnTheScreen();
    expect(view.getByRole('header', { name: 'الرَّحْمَنُ' })).toBeOnTheScreen();
  });

  it('draws the eyebrow in gold ink', async () => {
    const view = await renderUi(<NameHero nameAr="الرَّحْمَنُ" position={2} />);
    expect(flatStyle(view.getByText('الاسم ٢').props.style)).toMatchObject({ color: themes.light.colors.goldInk });
  });

  it('uses no raw colour values', () => {
    expect(featureComponentLiterals('features/names/components/NameHero.tsx')).toEqual([]);
  });

  afterEach(() => resetWindowSize());

  it.each([
    ['iPhone', 390, 844, 240],
    ['iPad portrait', 834, 1194, 276],
    ['iPad landscape', 1194, 834, 276],
  ])('gives the name the whole block and room for its marks on %s', async (_name, width, height, expected) => {
    setWindowSize(width, height);
    const view = await renderUi(<NameHero nameAr="نَصٌّ" position={1} />);
    const name = flatStyle(view.getByTestId('name-hero-name').props.style);

    expect(flatStyle(view.getByTestId('name-hero').props.style).width).toBe(expected);
    expect(name.alignSelf).toBe('stretch');
    expect(name.paddingTop).toBeGreaterThanOrEqual(24);
    expect(name.marginTop).toBe(-Number(name.paddingTop));
  });
});
