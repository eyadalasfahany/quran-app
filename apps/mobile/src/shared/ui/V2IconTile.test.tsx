import { flatStyle, locales, renderUi } from '../../../jest/render-ui';
import { rawColorLiterals } from '../../../jest/ui-source';
import { themes } from '@/core/theme';

import { V2IconTile } from './V2IconTile';

const beadString = {
  xml: '<svg width="15.2167" height="18.6083" viewBox="0 0 15.2167 18.6083" fill="none"><path d="M1 1L2 2" stroke="currentColor"/></svg>',
};

type HostNode = { type: string; props: Record<string, unknown>; children: unknown[] | null };

/** Host nodes of one native type in a rendered tree: react-native-svg's parts are host elements in the JSON tree. */
function hostNodes(node: unknown, type: string): HostNode[] {
  if (node === null || typeof node !== 'object') {
    return [];
  }
  if (Array.isArray(node)) {
    return node.flatMap((child) => hostNodes(child, type));
  }
  const json = node as HostNode;
  return (json.type === type ? [json] : []).concat(hostNodes(json.children, type));
}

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

  it('reads its gradient from the dark theme too', async () => {
    const view = await renderUi(<V2IconTile icon={chevron} />, {
      theme: 'dark',
    });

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

  it('draws an svg icon in the ink colour at the icon size', async () => {
    const view = await renderUi(<V2IconTile icon={beadString} />);
    const [svg] = hostNodes(view.toJSON(), 'RNSVGSvgView');

    expect(svg?.props).toMatchObject({
      color: theme.colors.iconTileInk,
      height: 22,
      width: 22,
      xml: beadString.xml,
    });
    expect(view.getByTestId('v2-icon-tile', hidden).props.accessibilityElementsHidden).toBe(true);
  });

  it('has no raw colour literals', () => {
    expect(rawColorLiterals('V2IconTile.tsx')).toEqual([]);
  });

  it('is translucent on a green card', async () => {
    const view = await renderUi(<V2IconTile icon={{ ios: 'pencil', android: 'edit' }} onBrand />);
    const style = flatStyle(view.getByTestId('v2-icon-tile', { includeHiddenElements: true }).props.style);

    expect(style.backgroundImage).toBeUndefined();
    expect(style.backgroundColor).toContain('0.14');
  });
});
