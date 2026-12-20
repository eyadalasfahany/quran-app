import { render } from '@testing-library/react-native';
import { useReducedMotion, withSpring } from 'react-native-reanimated';

import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { renderUi } from '../../../../jest/render-ui';
import { beadMaterials } from '../art/bead-materials';
import { SibhaBeadLayer } from './SibhaBeadLayer';

jest.mock('react-native-reanimated', () => {
  const actual = jest.requireActual<typeof import('react-native-reanimated')>('react-native-reanimated');
  return {
    __esModule: true,
    ...actual,
    default: actual.default,
    useReducedMotion: jest.fn(() => false),
    withSpring: jest.fn(actual.withSpring),
  };
});

const HIDDEN = { includeHiddenElements: true };
const mockReduceMotion = useReducedMotion as unknown as jest.Mock;
const materials = beadMaterials('light');

function layer(filled: number, startAt = filled, beads = 33) {
  return <SibhaBeadLayer beads={beads} filled={filled} materials={materials} size={300} startAt={startAt} testID="s" />;
}

describe('SibhaBeadLayer', () => {
  beforeEach(() => {
    mockReduceMotion.mockReturnValue(false);
    (withSpring as unknown as jest.Mock).mockClear();
  });

  it('draws every bead of the string', async () => {
    const view = await renderUi(layer(5, 5, 99));

    expect(view.getAllByTestId(/^s-bead-\d+$/, HIDDEN)).toHaveLength(99);
  });

  it('animates the three newest counted beads and draws the rest still', async () => {
    const view = await renderUi(layer(10));

    for (const index of [7, 8, 9]) {
      expect(view.getByTestId(`s-bead-${index}-current`, HIDDEN)).toBeTruthy();
    }
    for (const index of [0, 6, 10, 32]) {
      expect(view.queryByTestId(`s-bead-${index}-current`, HIDDEN)).toBeNull();
    }
  });

  it('springs from where it starts to the count, so a new lap moves its first bead in', async () => {
    await renderUi(layer(1, 0));

    expect(withSpring).toHaveBeenCalledWith(1, expect.objectContaining({ dampingRatio: 1 }));
  });

  it('does not animate when it starts where it should be', async () => {
    await renderUi(layer(12));

    expect(withSpring).not.toHaveBeenCalled();
  });

  it('springs on one more count and jumps on any other change', async () => {
    const view = await render(layer(4));

    await view.rerender(layer(5));
    expect(withSpring).toHaveBeenCalledTimes(1);

    await view.rerender(layer(9));
    expect(withSpring).toHaveBeenCalledTimes(1);
  });

  it('never springs under Reduce Motion', async () => {
    mockReduceMotion.mockReturnValue(true);
    const view = await render(layer(4));

    await view.rerender(layer(5));

    expect(withSpring).not.toHaveBeenCalled();
  });

  it('uses theme tokens rather than raw colours', () => {
    expect(rawColorLiteralsInFeature('src/features/sibha/components/SibhaBeadLayer.tsx')).toEqual([]);
  });
});
