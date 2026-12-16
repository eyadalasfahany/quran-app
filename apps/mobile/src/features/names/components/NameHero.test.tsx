import { flatStyle, renderUi } from '../../../../jest/render-ui';
import { featureComponentLiterals } from '../../../../jest/ui-source';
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
});
