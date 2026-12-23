import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { flatStyle, renderUi } from '../../../../jest/render-ui';
import { beadMaterials } from '../art/bead-materials';
import { SibhaStaticBead, type SibhaBeadState } from './SibhaStaticBead';

const HIDDEN = { includeHiddenElements: true };

async function bead(state: SibhaBeadState, theme: 'light' | 'dark' = 'light') {
  const view = await renderUi(
    <SibhaStaticBead materials={beadMaterials(theme)} radius={11} state={state} testID="bead" x={100} y={50} />,
    { theme },
  );
  return flatStyle(view.getByTestId('bead', HIDDEN).props.style);
}

describe('SibhaStaticBead', () => {
  it('sits centred on its point, as a circle of its radius', async () => {
    const style = await bead('stone');

    expect(style).toMatchObject({ borderRadius: 11, height: 22, left: 89, position: 'absolute', top: 39, width: 22 });
  });

  it.each(['stone', 'gold', 'current'] as const)('paints a %s bead in its material', async (state) => {
    const style = await bead(state);

    expect(String(style.backgroundImage)).toContain(beadMaterials('light')[state][1]);
  });

  it('draws the current bead larger, with its glow; the others get a soft shadow at their size', async () => {
    const current = await bead('current', 'dark');
    const gold = await bead('gold');

    expect(current.transform).toEqual([{ scale: 12.5 / 11 }]);
    expect(current.boxShadow).toBe(`0 0 22px ${beadMaterials('dark').glow}`);
    expect(gold.transform).toBeUndefined();
    expect(gold.boxShadow).toBe(`0 1px 2px ${beadMaterials('light').shadow}`);
  });

  it('uses the dark materials in dark', async () => {
    const style = await bead('stone', 'dark');

    expect(String(style.backgroundImage)).toContain(beadMaterials('dark').stone[1]);
  });

  it('is hidden from screen readers and takes no touches', async () => {
    const view = await renderUi(
      <SibhaStaticBead materials={beadMaterials('light')} radius={11} state="gold" testID="bead" x={0} y={0} />,
    );

    const node = view.getByTestId('bead', HIDDEN);
    expect(node.props.importantForAccessibility).toBe('no');
    expect(node.props.pointerEvents).toBe('none');
  });

  it('uses theme tokens rather than raw colours', () => {
    expect(rawColorLiteralsInFeature('src/features/sibha/components/SibhaStaticBead.tsx')).toEqual([]);
  });
});
