import { flatStyle, locales, renderUi } from '../../../jest/render-ui';
import { rawColorLiterals } from '../../../jest/ui-source';
import { themes } from '@/core/theme';

import { V2IconTile } from './V2IconTile';

const chevron = { ios: 'chevron.right', android: 'chevron_right' } as const;
const theme = themes.light;
// Decorative icons are hidden from screen readers, so queries have to opt in to see them.
const hidden = { includeHiddenElements: true };

describe('V2IconTile', () => {
  it('renders a 44 pt square with radius 14 and the diagonal icon gradient', async () => {
    const view = await renderUi(<V2IconTile icon={chevron} />);
    const style = flatStyle(view.getByTestId('v2-icon-tile', hidden).props.style);

    expect(style).toMatchObject({ borderRadius: 14, height: 44, width: 44 });
    expect(String(style.backgroundImage)).toBe(
      `linear-gradient(143deg, ${theme.colors.iconTileStart} 0%, ${theme.colors.iconTileEnd} 71%)`,
    );
  });

  it('renders the 52 pt check tile with the tile radius', async () => {
    const view = await renderUi(<V2IconTile icon={chevron} size={52} />);
    const style = flatStyle(view.getByTestId('v2-icon-tile', hidden).props.style);

    expect(style).toMatchObject({ borderRadius: 16, height: 52, width: 52 });
  });

  it('renders the 72 pt empty-state tile with radius 22', async () => {
    const view = await renderUi(<V2IconTile icon={chevron} size={72} />);
    const style = flatStyle(view.getByTestId('v2-icon-tile', hidden).props.style);

    expect(style).toMatchObject({ borderRadius: 22, height: 72, width: 72 });
  });

  it('renders the 64 pt empty-state tile with radius 20', async () => {
    const view = await renderUi(<V2IconTile icon={chevron} size={64} />);
    const style = flatStyle(view.getByTestId('v2-icon-tile', hidden).props.style);

    expect(style).toMatchObject({ borderRadius: 20, height: 64, width: 64 });
  });

  it('reads its gradient from the dark theme too', async () => {
    const view = await renderUi(<V2IconTile icon={chevron} />, { theme: 'dark' });

    expect(String(flatStyle(view.getByTestId('v2-icon-tile', hidden).props.style).backgroundImage)).toContain(
      themes.dark.colors.iconTileStart,
    );
  });

  it('is decorative: hidden from screen readers', async () => {
    const view = await renderUi(<V2IconTile icon={chevron} />);
    const tile = view.getByTestId('v2-icon-tile', hidden);

    expect(tile.props.accessibilityElementsHidden).toBe(true);
    expect(tile.props.importantForAccessibility).toBe('no-hide-descendants');
  });

  it.each(locales)('renders under %s', async (locale) => {
    const view = await renderUi(<V2IconTile icon={chevron} />, { locale });

    expect(view.getByTestId('v2-icon-tile', hidden)).toBeTruthy();
  });

  it('has no raw colour literals', () => {
    expect(rawColorLiterals('V2IconTile.tsx')).toEqual([]);
  });
});
