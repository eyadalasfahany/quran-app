import { shareCardPalettes } from '@quran/design-tokens';
import { Children, isValidElement, type ReactElement } from 'react';
import { SvgXml } from 'react-native-svg';

import { ayahOrnament } from '@/features/home/art/home-v2-art';

import { renderUi } from '../../../../../jest/render-ui';

import { AyahShareArt } from './AyahShareArt';

const SHOWN = { includeHiddenElements: true } as const;

function art(props: Partial<React.ComponentProps<typeof AyahShareArt>> = {}) {
  return <AyahShareArt art="pattern" height={400} width={540} {...props} />;
}

// The SVG copies a layer draws, read from the layer's wrapper: each copy is an SvgXml with its markup.
function copiesOf(view: Pick<Awaited<ReturnType<typeof renderUi>>, 'getByTestId'>, wrapperId: string) {
  const children = Children.toArray(view.getByTestId(wrapperId, SHOWN).props.children) as ReactElement<{ xml: string; style: Record<string, unknown> }>[];
  return children.filter((child) => isValidElement(child) && child.type === SvgXml);
}

describe('AyahShareArt', () => {
  it('draws the gold pattern for the dark palettes', async () => {
    const view = await renderUi(art({ art: 'pattern' }), { locale: 'en' });

    expect(view.getByTestId('ayah-share-art-pattern', SHOWN)).toBeOnTheScreen();
    expect(view.queryByTestId('ayah-share-art-ornament', SHOWN)).toBeNull();
    expect(copiesOf(view, 'ayah-share-art-pattern')).toHaveLength(1);
  });

  it('draws the pattern a second time on a card taller than 1100 image px', async () => {
    // 1100 image px at a 540 pt card is 550 pt, so a 600 pt card gets a second copy.
    const view = await renderUi(art({ height: 600, width: 540 }), { locale: 'en' });

    expect(copiesOf(view, 'ayah-share-art-pattern')).toHaveLength(2);
  });

  it('draws the ornament twice, in opposite corners, for the light palettes', async () => {
    const view = await renderUi(art({ art: 'ornament' }), { locale: 'en' });

    expect(view.getByTestId('ayah-share-art-ornament', SHOWN)).toBeOnTheScreen();
    expect(view.queryByTestId('ayah-share-art-pattern', SHOWN)).toBeNull();
    const [first, second] = copiesOf(view, 'ayah-share-art-ornament');
    expect(copiesOf(view, 'ayah-share-art-ornament')).toHaveLength(2);
    expect(first?.props.xml).toBe(ayahOrnament);
    expect(first?.props.style).toEqual(expect.objectContaining({ left: expect.any(Number), top: expect.any(Number) }));
    expect(second?.props.style).toEqual(expect.objectContaining({ bottom: expect.any(Number), right: expect.any(Number) }));
  });

  it('draws nothing for the plain palette', async () => {
    const view = await renderUi(art({ art: 'none' }), { locale: 'en' });

    expect(view.queryByTestId('ayah-share-art', SHOWN)).toBeNull();
    expect(view.queryByTestId('ayah-share-art-pattern', SHOWN)).toBeNull();
    expect(view.queryByTestId('ayah-share-art-ornament', SHOWN)).toBeNull();
  });

  it('is hidden from assistive technology and takes no touches', async () => {
    const view = await renderUi(art({ art: 'pattern' }), { locale: 'en' });
    const layer = view.getByTestId('ayah-share-art', SHOWN);

    expect(layer.props.accessibilityElementsHidden).toBe(true);
    expect(layer.props.importantForAccessibility).toBe('no-hide-descendants');
    expect(layer.props.pointerEvents).toBe('none');
  });

  it('uses the three art values the palette tokens use', () => {
    const arts = new Set(Object.values(shareCardPalettes).map((p) => p.art));
    expect([...arts].sort()).toEqual(['none', 'ornament', 'pattern']);
  });
});
