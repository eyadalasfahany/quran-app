import { flatStyle, renderUi } from '../../../../jest/render-ui';
import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { themes } from '@/core/theme';
import type { ConfettiPiece } from '../art/celebration-pieces';

import { CelebrationConfetti } from './CelebrationConfetti';

const piece: ConfettiPiece = {
  left: 10,
  top: 20,
  width: 8,
  height: 8,
  round: true,
  color: 'goldBright',
  rotate: 47,
  dx: -45,
  dy: 51,
  delay: 40,
};

describe('CelebrationConfetti', () => {
  it('draws the piece in its token colour, at its place, round when the piece is round', async () => {
    const view = await renderUi(<CelebrationConfetti piece={piece} testID="piece" />);
    const style = flatStyle(view.getByTestId('piece').props.style);

    expect(style).toMatchObject({ backgroundColor: themes.light.colors.goldBright, borderRadius: 4, left: 10, position: 'absolute', top: 20 });
    expect(style.width).toBe(8);
    expect(style.height).toBe(8);
  });

  it('draws a square piece with a small corner', async () => {
    const view = await renderUi(<CelebrationConfetti piece={{ ...piece, round: false, width: 6, height: 11, color: 'brand' }} testID="piece" />);

    expect(flatStyle(view.getByTestId('piece').props.style)).toMatchObject({ backgroundColor: themes.light.colors.brand, borderRadius: 2 });
  });

  it('has no label of its own, so it is never read', async () => {
    const view = await renderUi(<CelebrationConfetti piece={piece} testID="piece" />);

    expect(view.getByTestId('piece').props.accessibilityLabel).toBeUndefined();
  });

  it('unmounts cleanly while it falls', async () => {
    const view = await renderUi(<CelebrationConfetti piece={piece} testID="piece" />);

    expect(() => view.unmount()).not.toThrow();
  });

  it('uses theme tokens rather than raw colours', () => {
    expect(rawColorLiteralsInFeature('src/features/rewards/components/CelebrationConfetti.tsx')).toEqual([]);
  });
});
