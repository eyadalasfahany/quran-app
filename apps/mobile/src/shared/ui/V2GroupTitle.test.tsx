import { flatStyle, locales, renderUi } from '../../../jest/render-ui';
import { rawColorLiterals } from '../../../jest/ui-source';
import { themes } from '@/core/theme';

import { V2GroupTitle } from './V2GroupTitle';

const theme = themes.light;

describe('V2GroupTitle', () => {
  it('renders the title as a header in the gold tone ink', async () => {
    const view = await renderUi(<V2GroupTitle title="الصلاة" tone="gold" />);

    expect(view.getByRole('header', { name: 'الصلاة' })).toBeOnTheScreen();
    expect(flatStyle(view.getByRole('header', { name: 'الصلاة' }).props.style).color).toBe(theme.colors.tileGoldInk);
  });

  it.each([
    ['green', 'tileGreenInk'],
    ['blue', 'tileBlueInk'],
    ['rose', 'tileRoseInk'],
    ['neutral', 'tileNeutralInk'],
  ] as const)('takes the %s tone ink', async (tone, token) => {
    const view = await renderUi(<V2GroupTitle testID="title" title="عنوان" tone={tone} />);

    expect(flatStyle(view.getByRole('header', { name: 'عنوان' }).props.style).color).toBe(theme.colors[token]);
  });

  it('takes the dark tile inks in the dark theme', async () => {
    const view = await renderUi(<V2GroupTitle title="الصلاة" tone="gold" />, { theme: 'dark' });

    expect(flatStyle(view.getByRole('header', { name: 'الصلاة' }).props.style).color).toBe(
      themes.dark.colors.tileGoldInk,
    );
  });

  it.each(locales)('renders under %s', async (locale) => {
    const view = await renderUi(<V2GroupTitle title="Prayer" tone="green" />, { locale });

    expect(view.getByRole('header', { name: 'Prayer' })).toBeOnTheScreen();
  });

  it('has no raw colour literals', () => {
    expect(rawColorLiterals('V2GroupTitle.tsx')).toEqual([]);
  });
});
