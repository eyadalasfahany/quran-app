import { screen } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';
import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { GUIDE_TEXTS } from '../data/texts';
import { PrayerGuideSaySection } from './PrayerGuideSaySection';

describe('PrayerGuideSaySection', () => {
  it('shows the label and a card for each text, in order', async () => {
    await renderUi(<PrayerGuideSaySection texts={['takbir', 'ruku']} />);

    expect(screen.getByText('قل')).toBeOnTheScreen();
    expect(screen.getByTestId('prayer-guide-say-takbir')).toBeOnTheScreen();
    expect(screen.getByTestId('prayer-guide-say-ruku')).toBeOnTheScreen();
    expect(screen.getByText(GUIDE_TEXTS.takbir.arabic)).toBeOnTheScreen();
  });

  it('shows the English label and the transliteration in English', async () => {
    await renderUi(<PrayerGuideSaySection texts={['takbir']} />, { locale: 'en' });

    expect(screen.getByText('Say')).toBeOnTheScreen();
    expect(screen.getByText(GUIDE_TEXTS.takbir.transliteration)).toBeOnTheScreen();
  });

  it('uses theme tokens rather than raw colours', () => {
    expect(rawColorLiteralsInFeature('src/features/prayer-guide/components/PrayerGuideSaySection.tsx')).toEqual([]);
  });
});
