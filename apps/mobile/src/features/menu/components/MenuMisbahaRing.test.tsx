import { screen } from '@testing-library/react-native';

import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { locales, renderUi, svgPaint } from '../../../../jest/render-ui';
import { themes } from '@/core/theme';

import { MenuMisbahaRing } from './MenuMisbahaRing';

// Decorative: hidden from screen readers, so queries opt in to see the beads.
const hidden = { includeHiddenElements: true };
const goldPayload = svgPaint(themes.light.colors.gold).payload;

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

async function beads(count: number, target: number | null = null) {
  const view = await renderUi(<MenuMisbahaRing count={count} target={target} testID="ring" />);
  return hostNodes(view.toJSON(), 'RNSVGCircle');
}

describe('MenuMisbahaRing', () => {
  it('draws the bead ring, hidden from accessibility', async () => {
    await renderUi(<MenuMisbahaRing count={0} target={33} testID="ring" />);

    expect(screen.getByTestId('ring', hidden)).toBeOnTheScreen();
    expect(screen.queryByRole('image')).toBeNull();
  });

  it('always draws 33 beads, whatever the target', async () => {
    expect(await beads(5)).toHaveLength(33);
    expect(await beads(5, 99)).toHaveLength(33);
    expect(await beads(5, 1000)).toHaveLength(33);
  });

  it('fills its 33 beads in step with a round of 100', async () => {
    const lit = (await beads(40, 100)).filter(
      (bead) => (bead.props.fill as { payload?: unknown }).payload === goldPayload,
    );

    // 40 of 100 is 13.2 beads of 33, so the 14th is reached.
    expect(lit).toHaveLength(14);
  });

  it.each([
    [0, 0],
    [21, 21],
    [33, 33],
    [34, 1],
    [100, 1],
  ])('count %s lights %s of the 33 beads', async (count, lit) => {
    const lightBeads = (await beads(count)).filter(
      (bead) => (bead.props.fill as { payload?: unknown }).payload === goldPayload,
    );

    expect(lightBeads).toHaveLength(lit);
  });

  it('shows the count and the «من» target line', async () => {
    await renderUi(<MenuMisbahaRing count={21} target={33} testID="ring" />);

    expect(screen.getByTestId('ring-count', hidden)).toHaveTextContent('٢١');
    expect(screen.getByText('من ٣٣', hidden)).toBeOnTheScreen();
  });

  it('hides the target line when there is no target', async () => {
    await renderUi(<MenuMisbahaRing count={21} target={null} testID="ring" />);

    expect(screen.getByTestId('ring-count', hidden)).toHaveTextContent('٢١');
    expect(screen.queryByText(/من/, hidden)).toBeNull();
  });

  it.each(locales)('renders in %s', async (locale) => {
    await renderUi(<MenuMisbahaRing count={21} target={33} testID="ring" />, { locale });

    expect(screen.getByTestId('ring', hidden)).toBeOnTheScreen();
  });

  it('uses theme tokens rather than raw colours', () => {
    expect(rawColorLiteralsInFeature('src/features/menu/components/MenuMisbahaRing.tsx')).toEqual([]);
  });
});
