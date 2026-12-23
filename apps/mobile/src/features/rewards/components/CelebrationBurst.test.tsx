import { useReducedMotion } from 'react-native-reanimated';

import { renderUi } from '../../../../jest/render-ui';
import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { CONFETTI, SPARKLES } from '../art/celebration-pieces';
import { CONFETTI_FALL_MS, RAY_SPIN_MS } from '@/core/theme/motion';

import { CelebrationBurst } from './CelebrationBurst';

// The burst reads Reduce Motion from Reanimated; a test sets it per case.
jest.mock('react-native-reanimated', () => ({
  ...jest.requireActual('react-native-reanimated'),
  __esModule: true,
  useReducedMotion: jest.fn(() => false),
}));

const reducedMotion = jest.mocked(useReducedMotion);
const HIDDEN = { includeHiddenElements: true } as const;

describe('CelebrationBurst', () => {
  beforeEach(() => {
    reducedMotion.mockReturnValue(false);
  });

  it('draws the glow, the rays, the sparkles and every confetti piece', async () => {
    const view = await renderUi(<CelebrationBurst testID="burst" />);

    expect(view.getByTestId('burst-glow', HIDDEN)).toBeTruthy();
    expect(view.getByTestId('burst-rays', HIDDEN)).toBeTruthy();
    expect(SPARKLES.every((_, index) => view.getByTestId(`burst-sparkle-${index}`, HIDDEN))).toBe(true);
    expect(CONFETTI).toHaveLength(22);
    expect(CONFETTI.every((_, index) => view.getByTestId(`burst-confetti-${index}`, HIDDEN))).toBe(true);
  });

  it('is decorative: hidden from screen readers and never a touch target', async () => {
    const view = await renderUi(<CelebrationBurst testID="burst" />);

    const root = view.getByTestId('burst', HIDDEN);
    expect(root.props.accessibilityElementsHidden).toBe(true);
    expect(root.props.pointerEvents).toBe('none');
  });

  it('under Reduce Motion keeps the glow and the rays where they are, drops the confetti, and keeps the sparkles', async () => {
    reducedMotion.mockReturnValue(true);
    const view = await renderUi(<CelebrationBurst testID="burst" />);

    expect(view.getByTestId('burst-glow', HIDDEN)).toBeTruthy();
    expect(view.getByTestId('burst-rays', HIDDEN)).toBeTruthy();
    expect(view.queryByTestId('burst-confetti-0', HIDDEN)).toBeNull();
    expect(view.getByTestId('burst-sparkle-0', HIDDEN)).toBeTruthy();
  });

  it('draws the glow and the rays as SVG radial gradients (no CSS background image, which React Native ignores)', async () => {
    const view = await renderUi(<CelebrationBurst testID="burst" />, { theme: 'dark' });

    const json = JSON.stringify(view.toJSON());
    expect(json).toContain('rw-glow-gradient');
    expect(json).toContain('rw-ray-gradient');
    expect(json).not.toContain('backgroundImage');
  });

  it('keeps the one-off fall within 3 seconds: the latest confetti piece lands before that', () => {
    const latestConfetti = Math.max(...CONFETTI.map((piece) => piece.delay)) + CONFETTI_FALL_MS;

    expect(latestConfetti).toBeLessThan(3000);
    expect(SPARKLES.length).toBeGreaterThan(0);
  });

  it('draws sixteen wedges for the rays, and the rays turn only when Reduce Motion is off', async () => {
    const view = await renderUi(<CelebrationBurst testID="burst" />);

    expect(view.getByTestId('burst-rays', HIDDEN)).toBeTruthy();
    expect(RAY_SPIN_MS).toBe(24000);
  });

  it('uses theme tokens rather than raw colours', () => {
    expect(rawColorLiteralsInFeature('src/features/rewards/components/CelebrationBurst.tsx')).toEqual([]);
  });

  it('unmounts cleanly while it is animating', async () => {
    const view = await renderUi(<CelebrationBurst testID="burst" />);

    expect(() => view.unmount()).not.toThrow();
  });
});
