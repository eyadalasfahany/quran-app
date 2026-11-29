import { screen } from '@testing-library/react-native';

import { flatStyle, renderUi } from '../../../../jest/render-ui';
import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { colors } from '@quran/design-tokens';
import { PrayerGuideChip } from './PrayerGuideChip';

describe('PrayerGuideChip', () => {
  it('renders its label in a gold pill', async () => {
    await renderUi(<PrayerGuideChip label="٣ مرات" testID="chip" />);

    expect(screen.getByText('٣ مرات')).toBeOnTheScreen();
    expect(flatStyle(screen.getByTestId('chip').props.style).backgroundColor).toBe(colors.light.tileGold);
  });

  it('renders in English', async () => {
    await renderUi(<PrayerGuideChip label="3 times" />, { locale: 'en' });

    expect(screen.getByText('3 times')).toBeOnTheScreen();
  });

  it('uses theme tokens rather than raw colours', () => {
    expect(rawColorLiteralsInFeature('src/features/prayer-guide/components/PrayerGuideChip.tsx')).toEqual([]);
  });
});
