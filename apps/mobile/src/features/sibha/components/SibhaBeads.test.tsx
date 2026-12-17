import { render, type RenderResult } from '@testing-library/react-native';
import { useReducedMotion, withSpring } from 'react-native-reanimated';

import { ThemeProvider } from '@/core/theme';
import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { flatStyle, renderUi } from '../../../../jest/render-ui';
import { beadMaterials } from '../art/bead-materials';
import { sibhaStringSpacing } from '../data/ring-layout';
import { sibhaBeadCentre, sibhaBeadLook } from './SibhaBead';
import { SibhaBeads } from './SibhaBeads';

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

// The beads are hidden from screen readers by design, so every query here includes hidden elements.
const HIDDEN = { includeHiddenElements: true };
const BEAD_IDS = /^sibha-beads-bead-\d+$/;
const mockReduceMotion = useReducedMotion as unknown as jest.Mock;
const light = beadMaterials('light');
type State = 'stone' | 'gold' | 'current';

function stringOf(count: number, extra: { beads?: number; round?: number } = {}) {
  return (
    <ThemeProvider name="light">
      <SibhaBeads count={count} size={300} {...extra} />
    </ThemeProvider>
  );
}

/** A bead's look: a moving bead shows it through its layers' opacity, a still one through its gradient. */
function stateOf(view: RenderResult, index: number): State {
  const id = `sibha-beads-bead-${index}`;
  const layered = view.queryByTestId(`${id}-current`, HIDDEN);
  if (layered !== null) {
    const shown = (['stone', 'gold', 'current'] as const).find(
      (layer) => flatStyle(view.getByTestId(`${id}-${layer}`, HIDDEN).props.style).opacity === 1,
    );
    return shown ?? 'stone';
  }
  const background = String(flatStyle(view.getByTestId(id, HIDDEN).props.style).backgroundImage);
  return background.includes(light.current[1]) ? 'current' : background.includes(light.gold[1]) ? 'gold' : 'stone';
}

function states(view: RenderResult): State[] {
  return view.getAllByTestId(BEAD_IDS, HIDDEN).map((_, index) => stateOf(view, index));
}

describe('SibhaBeads', () => {
  beforeEach(() => {
    mockReduceMotion.mockReturnValue(false);
    (withSpring as unknown as jest.Mock).mockClear();
  });

  it.each([
    [0, 0],
    [1, 1],
    [7, 7],
    [33, 33],
    [34, 1],
  ])('counts the beads the count has reached: count %i counts %i beads', async (count, counted) => {
    const view = await render(stringOf(count));

    const looks = states(view);
    expect(looks).toHaveLength(33);
    expect(looks.filter((look) => look !== 'stone')).toHaveLength(counted);
  });

  it('shows the newest counted bead as the current bead and the ones before it gold', async () => {
    const view = await render(stringOf(7));

    const looks = states(view);
    expect(looks.indexOf('current')).toBe(6);
    expect(looks.slice(0, 6)).toEqual(Array(6).fill('gold'));
  });

  it('animates only the few beads a count moves; the rest are drawn still', async () => {
    const view = await render(stringOf(60, { beads: 100 }));

    const moving = view.getAllByTestId(BEAD_IDS, HIDDEN).filter((_, index) => view.queryByTestId(`sibha-beads-bead-${index}-current`, HIDDEN));
    expect(moving).toHaveLength(3);
  });

  it('places a still bead past the gap on the circle', async () => {
    const view = await render(stringOf(7));

    const { gap, radius, step } = sibhaStringSpacing(33);
    const centre = sibhaBeadCentre(7, 1, 300, step, gap);
    const style = flatStyle(view.getByTestId('sibha-beads-bead-7', HIDDEN).props.style);
    expect(style.left).toBeCloseTo(centre.x - radius, 5);
    expect(style.top).toBeCloseTo(centre.y - radius, 5);
  });

  it('keeps the string in the left-to-right direction, so RTL never mirrors it', async () => {
    const arabic = await renderUi(<SibhaBeads count={3} size={300} />, { locale: 'ar' });
    const english = await renderUi(<SibhaBeads count={3} size={300} />, { locale: 'en' });

    expect(flatStyle(arabic.getByTestId('sibha-beads', HIDDEN).props.style).direction).toBe('ltr');
    expect(flatStyle(english.getByTestId('sibha-beads-bead-10', HIDDEN).props.style).left).toBe(
      flatStyle(arabic.getByTestId('sibha-beads-bead-10', HIDDEN).props.style).left,
    );
  });

  it('springs the next bead across the gap when the count goes up by one', async () => {
    const view = await render(stringOf(6));
    (withSpring as unknown as jest.Mock).mockClear();

    await view.rerender(stringOf(7));

    expect(withSpring).toHaveBeenCalledWith(7, expect.objectContaining({ dampingRatio: 1 }));
  });

  it('starts a fresh string when a lap ends and springs its first bead in', async () => {
    const view = await render(stringOf(33));
    (withSpring as unknown as jest.Mock).mockClear();

    await view.rerender(stringOf(34));

    // The spring itself runs on the UI thread; Jest only sees it start.
    expect(withSpring).toHaveBeenCalledWith(1, expect.any(Object));
  });

  it('sets the beads at once on a reset, with no animation', async () => {
    const view = await render(stringOf(12));
    (withSpring as unknown as jest.Mock).mockClear();

    await view.rerender(stringOf(0));

    expect(withSpring).not.toHaveBeenCalled();
    expect(states(view).every((look) => look === 'stone')).toBe(true);
  });

  it('sets the beads at once, with no spring, when Reduce Motion is on', async () => {
    mockReduceMotion.mockReturnValue(true);
    const view = await render(stringOf(6));

    await view.rerender(stringOf(7));

    expect(withSpring).not.toHaveBeenCalled();
  });

  it('draws one bead per count of the round, smaller when there are more', async () => {
    const hundred = await render(stringOf(40, { beads: 100 }));
    const classic = await render(stringOf(40));

    expect(states(hundred)).toHaveLength(100);
    expect(states(hundred).indexOf('current')).toBe(39);
    expect(states(classic).indexOf('current')).toBe(6);
    expect(flatStyle(hundred.getByTestId('sibha-beads-bead-80', HIDDEN).props.style).width).toBeLessThan(
      flatStyle(classic.getByTestId('sibha-beads-bead-20', HIDDEN).props.style).width as number,
    );
  });

  it('shares a long custom round out over 100 beads, one lap per round', async () => {
    const view = await render(stringOf(250, { beads: 100, round: 500 }));

    // 250 of 500 is half the round: bead 50.
    expect(states(view).indexOf('current')).toBe(49);
  });

  it('draws a new string at once, with no spring, when the target changes', async () => {
    const view = await render(stringOf(5));
    (withSpring as unknown as jest.Mock).mockClear();

    await view.rerender(stringOf(6, { beads: 100 }));

    expect(withSpring).not.toHaveBeenCalled();
    expect(states(view)).toHaveLength(100);
  });

  it('draws the imam bead and a tassel', async () => {
    const view = await render(stringOf(3));

    expect(view.getByTestId('sibha-beads-imam', HIDDEN)).toBeTruthy();
    expect(view.getByTestId('sibha-beads-tassel', HIDDEN)).toBeTruthy();
    expect(beadMaterials('light').tassel[0]).not.toBe(beadMaterials('dark').tassel[0]);
  });

  it('is hidden from screen readers and takes no touches', async () => {
    const view = await renderUi(<SibhaBeads count={3} size={300} />);

    const root = view.getByTestId('sibha-beads', HIDDEN);
    expect(root.props.importantForAccessibility).toBe('no-hide-descendants');
    expect(root.props.pointerEvents).toBe('none');
  });

  it('uses theme tokens rather than raw colours', () => {
    expect(rawColorLiteralsInFeature('src/features/sibha/components/SibhaBeads.tsx')).toEqual([]);
  });
});

describe('sibhaBeadLook', () => {
  it('splits a bead between its looks so they always sum to one', () => {
    for (const progress of [0, 0.5, 3, 3.25, 6.7, 33]) {
      for (let index = 0; index < 33; index += 1) {
        const look = sibhaBeadLook(index, progress);
        expect(look.stone + look.gold + look.current).toBeCloseTo(1, 10);
      }
    }
  });

  it('blends the moving bead from stone to current while it crosses the gap', () => {
    expect(sibhaBeadLook(6, 6)).toEqual({ current: 0, gold: 0, shift: 1, stone: 1 });
    expect(sibhaBeadLook(6, 6.5)).toEqual({ current: 0.5, gold: 0, shift: 0.5, stone: 0.5 });
    expect(sibhaBeadLook(6, 7)).toEqual({ current: 1, gold: 0, shift: 0, stone: 0 });
    expect(sibhaBeadLook(5, 6.5)).toEqual({ current: 0.5, gold: 0.5, shift: 0, stone: 0 });
  });
});
