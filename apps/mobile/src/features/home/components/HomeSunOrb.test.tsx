import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { renderUi } from '../../../../jest/render-ui';

import { HomeSunOrb } from './HomeSunOrb';

const staticStyle = { opacity: 1, transform: [{ scale: 1 }] };

describe('HomeSunOrb', () => {
  it('draws layered bloom rings and hides them from accessibility', async () => {
    const view = await renderUi(
      <HomeSunOrb coreStyle={staticStyle} midGlowStyle={staticStyle} outerBloomStyle={staticStyle} testID="orb" />,
    );
    const root = view.getByTestId('orb', { includeHiddenElements: true });

    expect(root.props.accessibilityElementsHidden).toBe(true);
    expect(view.getByTestId('orb-sun', { includeHiddenElements: true })).toBeOnTheScreen();
    expect(view.getByTestId('orb-outer', { includeHiddenElements: true })).toBeOnTheScreen();
    expect(view.getByTestId('orb-mid', { includeHiddenElements: true })).toBeOnTheScreen();
  });

  it('keeps raw colour literals out of its styles', () => {
    expect(rawColorLiteralsInFeature('src/features/home/components/HomeSunOrb.tsx')).toEqual([]);
  });
});