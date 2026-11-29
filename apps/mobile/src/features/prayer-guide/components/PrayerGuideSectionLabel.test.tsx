import { screen } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';
import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { PrayerGuideSectionLabel } from './PrayerGuideSectionLabel';

describe('PrayerGuideSectionLabel', () => {
  it('renders the label in Arabic', async () => {
    await renderUi(<PrayerGuideSectionLabel label="قل" />);

    expect(screen.getByText('قل')).toBeOnTheScreen();
  });

  it('renders the label in English', async () => {
    await renderUi(<PrayerGuideSectionLabel label="Say" />, { locale: 'en' });

    expect(screen.getByText('Say')).toBeOnTheScreen();
  });

  it('uses theme tokens rather than raw colours', () => {
    expect(rawColorLiteralsInFeature('src/features/prayer-guide/components/PrayerGuideSectionLabel.tsx')).toEqual([]);
  });
});
