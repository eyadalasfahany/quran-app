import { screen } from '@testing-library/react-native';

import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { locales, renderUi } from '../../../../jest/render-ui';

import { MenuMisbahaRing } from './MenuMisbahaRing';

describe('MenuMisbahaRing', () => {
  it('draws the bead ring, hidden from accessibility', async () => {
    await renderUi(<MenuMisbahaRing testID="ring" />);

    expect(screen.getByTestId('ring', { includeHiddenElements: true })).toBeOnTheScreen();
    expect(screen.queryByRole('image')).toBeNull();
  });

  it.each(locales)('renders in %s', async (locale) => {
    await renderUi(<MenuMisbahaRing testID="ring" />, { locale });

    expect(screen.getByTestId('ring', { includeHiddenElements: true })).toBeOnTheScreen();
  });

  it('uses theme tokens rather than raw colours', () => {
    expect(rawColorLiteralsInFeature('src/features/menu/components/MenuMisbahaRing.tsx')).toEqual([]);
  });
});
