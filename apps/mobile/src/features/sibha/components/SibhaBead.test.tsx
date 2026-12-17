import { useSharedValue } from 'react-native-reanimated';

import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { flatStyle, renderUi } from '../../../../jest/render-ui';
import { beadMaterials } from '../art/bead-materials';
import { sibhaStringSpacing } from '../data/ring-layout';
import { SibhaBead } from './SibhaBead';

// A bead owns no animation of its own; this wrapper supplies the progress the string would pass down.
function Bead({ progress, index = 0, theme = 'light' }: { progress: number; index?: number; theme?: 'light' | 'dark' }) {
  const shared = useSharedValue(progress);
  return (
    <SibhaBead
      index={index}
      materials={beadMaterials(theme)}
      progress={shared}
      size={300}
      spacing={sibhaStringSpacing(33)}
      testID="bead"
    />
  );
}

const HIDDEN = { includeHiddenElements: true };
const style = (view: Awaited<ReturnType<typeof renderUi>>, id: string) => flatStyle(view.getByTestId(id, HIDDEN).props.style);

describe('SibhaBead', () => {
  it.each([
    ['stone', 0],
    ['gold', 5],
    ['current', 1],
  ] as const)('shows only its %s layer at that progress', async (layer, progress) => {
    const view = await renderUi(<Bead progress={progress} />);

    for (const other of ['stone', 'gold', 'current'] as const) {
      expect(style(view, `bead-${other}`).opacity).toBe(other === layer ? 1 : 0);
    }
  });

  it('paints each layer with its material from the theme', async () => {
    const light = await renderUi(<Bead progress={0} />);
    const dark = await renderUi(<Bead progress={0} theme="dark" />);

    expect(String(style(light, 'bead-stone').backgroundImage)).toContain(beadMaterials('light').stone[1]);
    expect(String(style(dark, 'bead-stone').backgroundImage)).toContain(beadMaterials('dark').stone[1]);
    expect(String(style(light, 'bead-current').backgroundImage)).toContain(beadMaterials('light').current[1]);
  });

  it('grows the current bead a little and leaves the others at their size', async () => {
    const current = await renderUi(<Bead progress={1} />);
    const stone = await renderUi(<Bead progress={0} />);

    const scaleOf = (view: Awaited<ReturnType<typeof renderUi>>) =>
      (style(view, 'bead').transform as unknown as [unknown, unknown, { scale: number }])[2].scale;
    expect(scaleOf(current)).toBeCloseTo(12.5 / 11, 5);
    expect(scaleOf(stone)).toBe(1);
    expect(style(stone, 'bead').width).toBe(22);
  });

  it('glows only in dark, where Figma draws a halo', async () => {
    const light = await renderUi(<Bead progress={1} />);
    const dark = await renderUi(<Bead progress={1} theme="dark" />);

    expect(style(dark, 'bead-current').boxShadow).toBe(`0 0 22px ${beadMaterials('dark').glow}`);
    expect(style(light, 'bead-current').boxShadow).toBe(`0 0 22px ${beadMaterials('light').glow}`);
    expect(beadMaterials('light').glow).toBe('rgba(0, 0, 0, 0)');
  });

  it('is hidden from screen readers and takes no touches', async () => {
    const view = await renderUi(<Bead progress={0} />);

    const bead = view.getByTestId('bead', HIDDEN);
    expect(bead.props.importantForAccessibility).toBe('no');
    expect(bead.props.pointerEvents).toBe('none');
  });

  it('uses theme tokens rather than raw colours', () => {
    expect(rawColorLiteralsInFeature('src/features/sibha/components/SibhaBead.tsx')).toEqual([]);
  });
});
