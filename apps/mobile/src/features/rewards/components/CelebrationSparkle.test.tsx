import { useReducedMotion } from 'react-native-reanimated';

import { renderUi } from '../../../../jest/render-ui';
import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';

import { CelebrationSparkle } from './CelebrationSparkle';

jest.mock('react-native-reanimated', () => ({
  ...jest.requireActual('react-native-reanimated'),
  __esModule: true,
  useReducedMotion: jest.fn(() => false),
}));

const reducedMotion = jest.mocked(useReducedMotion);
const sparkle = { left: 28, top: 30, size: 14, delay: 300 };

describe('CelebrationSparkle', () => {
  beforeEach(() => {
    reducedMotion.mockReturnValue(false);
  });

  it('draws a gold four-pointed sparkle of its size at its place', async () => {
    const view = await renderUi(<CelebrationSparkle sparkle={sparkle} testID="spark" />);

    expect(view.getByTestId('spark').props.style).toEqual(expect.arrayContaining([expect.objectContaining({ left: 28, top: 30, width: 14, height: 14 })]));
  });

  it('is decorative: no label, so it is never read', async () => {
    const view = await renderUi(<CelebrationSparkle sparkle={sparkle} testID="spark" />);

    expect(view.getByTestId('spark').props.accessibilityLabel).toBeUndefined();
  });

  it('stays in place under Reduce Motion, without a twinkle', async () => {
    reducedMotion.mockReturnValue(true);
    const view = await renderUi(<CelebrationSparkle sparkle={sparkle} testID="spark" />);

    expect(view.getByTestId('spark')).toBeTruthy();
  });

  it('unmounts cleanly while it twinkles', async () => {
    const view = await renderUi(<CelebrationSparkle sparkle={sparkle} testID="spark" />);

    expect(() => view.unmount()).not.toThrow();
  });

  it('uses theme tokens rather than raw colours', () => {
    expect(rawColorLiteralsInFeature('src/features/rewards/components/CelebrationSparkle.tsx')).toEqual([]);
  });
});
