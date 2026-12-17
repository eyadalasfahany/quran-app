import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { renderUi } from '../../../../jest/render-ui';

import { HomeMoonOrb, MOON_ORB_BOX } from './HomeMoonOrb';

const staticStyle = { opacity: 1, transform: [{ scale: 1 }] };

describe('HomeMoonOrb', () => {
  it('draws the glow, ring and crescent, and hides them from accessibility', async () => {
    const view = await renderUi(
      <HomeMoonOrb coreStyle={staticStyle} midGlowStyle={staticStyle} outerBloomStyle={staticStyle} testID="orb" />,
    );
    const root = view.getByTestId('orb', { includeHiddenElements: true });

    expect(root.props.accessibilityElementsHidden).toBe(true);
    expect(root).toHaveStyle({ height: MOON_ORB_BOX, width: MOON_ORB_BOX });
    expect(view.getByTestId('orb-core', { includeHiddenElements: true })).toBeOnTheScreen();
    expect(view.getByTestId('orb-outer', { includeHiddenElements: true })).toBeOnTheScreen();
    expect(view.getByTestId('orb-mid', { includeHiddenElements: true })).toBeOnTheScreen();
  });

  it('applies the idle motion styles to its layers', async () => {
    const pulse = { opacity: 0.4 };
    const view = await renderUi(
      <HomeMoonOrb coreStyle={staticStyle} midGlowStyle={pulse} outerBloomStyle={staticStyle} testID="orb" />,
    );

    expect(view.getByTestId('orb-mid', { includeHiddenElements: true })).toHaveStyle({ opacity: 0.4 });
  });

  it('keeps raw colour literals out of its styles', () => {
    expect(rawColorLiteralsInFeature('src/features/home/components/HomeMoonOrb.tsx')).toEqual([]);
  });
});
