import { act } from '@testing-library/react-native';
import { Text } from 'react-native';
import { getAnimatedStyle, setUpTests, useReducedMotion } from 'react-native-reanimated';

import { ThemeProvider } from '@/core/theme';

import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { locales, renderUi } from '../../../../jest/render-ui';
import { MushafControlsSlide } from './MushafControlsSlide';

jest.mock('react-native-reanimated', () => {
  const actual = jest.requireActual<typeof import('react-native-reanimated')>('react-native-reanimated');
  return { ...actual, __esModule: true, default: actual.default, useReducedMotion: jest.fn(() => false) };
});

setUpTests();

const HIDDEN = { includeHiddenElements: true };
const translateY = (node: unknown) =>
  (getAnimatedStyle as unknown as (node: unknown) => { transform: { translateY: number }[] })(node).transform[0]!.translateY;

function slide(props: Partial<Parameters<typeof MushafControlsSlide>[0]> = {}) {
  return (
    <MushafControlsSlide distance={120} edge="top" hidden={false} testID="slide" {...props}>
      <Text>controls</Text>
    </MushafControlsSlide>
  );
}

type View = Awaited<ReturnType<typeof renderUi>>;

async function rerender(view: View, props: Partial<Parameters<typeof MushafControlsSlide>[0]>) {
  await act(async () => {
    view.rerender(<ThemeProvider name="light">{slide(props)}</ThemeProvider>);
  });
}

async function advance(ms: number) {
  await act(async () => {
    jest.advanceTimersByTime(ms);
  });
}

describe('MushafControlsSlide', () => {
  afterEach(() => {
    jest.mocked(useReducedMotion).mockReturnValue(false);
    jest.useRealTimers();
  });

  it.each(locales)('shows its content in place, touchable and readable (%s)', async (locale) => {
    const view = await renderUi(slide(), { locale });
    const node = view.getByTestId('slide');
    expect(view.getByText('controls')).toBeOnTheScreen();
    expect(translateY(node)).toBe(0);
    expect(node.props.pointerEvents).toBe('box-none');
    expect(node.props.accessibilityElementsHidden).toBe(false);
    expect(node.props.importantForAccessibility).toBe('auto');
  });

  it('draws nothing when it starts hidden', async () => {
    const view = await renderUi(slide({ hidden: true }));
    expect(view.queryByTestId('slide', HIDDEN)).toBeNull();
  });

  it.each([
    ['top', -1],
    ['bottom', 1],
  ] as const)('hides out of the %s edge: mounted and untouchable while it moves, gone once it lands', async (edge, sign) => {
    jest.useFakeTimers();
    const view = await renderUi(slide({ edge }));
    await rerender(view, { edge, hidden: true });
    await advance(50);
    const node = view.getByTestId('slide', HIDDEN);
    expect(node.props.pointerEvents).toBe('none');
    expect(node.props.accessibilityElementsHidden).toBe(true);
    expect(node.props.importantForAccessibility).toBe('no-hide-descendants');
    // Partway out of its own edge, not faded.
    expect(Math.sign(translateY(node))).toBe(sign);
    expect(Math.abs(translateY(node))).toBeLessThan(120);
    await advance(2000);
    expect(view.queryByTestId('slide', HIDDEN)).toBeNull();
  });

  it('comes back the same way it left', async () => {
    jest.useFakeTimers();
    const view = await renderUi(slide());
    await rerender(view, { hidden: true });
    await advance(2000);
    await rerender(view, { hidden: false });
    await advance(50);
    const node = view.getByTestId('slide');
    expect(node.props.pointerEvents).toBe('box-none');
    expect(translateY(node)).toBeLessThan(0);
    expect(translateY(node)).toBeGreaterThan(-120);
    await advance(2000);
    expect(translateY(view.getByTestId('slide'))).toBeCloseTo(0, 3);
  });

  it('shows and hides at once under Reduce Motion', async () => {
    jest.useFakeTimers();
    jest.mocked(useReducedMotion).mockReturnValue(true);
    const view = await renderUi(slide());
    await rerender(view, { hidden: true });
    expect(view.queryByTestId('slide', HIDDEN)).toBeNull();
    await rerender(view, { hidden: false });
    await advance(16);
    expect(translateY(view.getByTestId('slide'))).toBe(0);
  });

  it('has no raw colour literals', () => {
    expect(rawColorLiteralsInFeature('src/features/reader/components/MushafControlsSlide.tsx')).toEqual([]);
  });
});
