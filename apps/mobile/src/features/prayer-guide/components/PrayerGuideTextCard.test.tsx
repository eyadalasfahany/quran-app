import { screen } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';
import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { PrayerGuideTextCard } from './PrayerGuideTextCard';

// Placeholder words only: the component renders whatever it is given, byte for byte.
const SAMPLE = {
  arabic: 'نص تجريبي ١ — ليس ذكرًا',
  transliteration: 'FIXTURE transliteration 1',
  translation: 'FIXTURE translation 1',
  times: 3,
  hisnNumber: 33,
};

describe('PrayerGuideTextCard', () => {
  it('shows the Arabic, the count and the source line in Arabic, without the transliteration', async () => {
    await renderUi(<PrayerGuideTextCard text={SAMPLE} />);

    expect(screen.getByText(SAMPLE.arabic)).toBeOnTheScreen();
    expect(screen.getByText('٣ مرات')).toBeOnTheScreen();
    expect(screen.getByText('حصن المسلم · ٣٣')).toBeOnTheScreen();
    expect(screen.queryByText(SAMPLE.transliteration)).toBeNull();
    expect(screen.queryByText(SAMPLE.translation)).toBeNull();
  });

  it('shows the transliteration and translation in English', async () => {
    await renderUi(<PrayerGuideTextCard text={SAMPLE} />, { locale: 'en' });

    expect(screen.getByText(SAMPLE.transliteration)).toBeOnTheScreen();
    expect(screen.getByText(SAMPLE.translation)).toBeOnTheScreen();
    expect(screen.getByText('3 times')).toBeOnTheScreen();
    expect(screen.getByText('Hisn al-Muslim · 33')).toBeOnTheScreen();
  });

  it('skips a missing transliteration in English and keeps the translation', async () => {
    await renderUi(<PrayerGuideTextCard text={{ ...SAMPLE, transliteration: null }} />, { locale: 'en' });

    expect(screen.queryByTestId('prayer-guide-text-card-transliteration')).toBeNull();
    expect(screen.getByText(SAMPLE.translation)).toBeOnTheScreen();
    expect(screen.queryByText('Arabic source text')).toBeNull();
  });

  it('shows the Arabic-source note in English when there is neither a transliteration nor a translation', async () => {
    await renderUi(<PrayerGuideTextCard text={{ ...SAMPLE, transliteration: null, translation: null }} />, { locale: 'en' });

    expect(screen.queryByTestId('prayer-guide-text-card-translation')).toBeNull();
    expect(screen.getByText('Arabic source text')).toBeOnTheScreen();
  });

  it('hides the count when the source gives none, and the source line when there is no number', async () => {
    await renderUi(<PrayerGuideTextCard text={{ ...SAMPLE, times: null, hisnNumber: null }} />);

    expect(screen.queryByTestId('prayer-guide-chip')).toBeNull();
    expect(screen.queryByText('حصن المسلم · ٣٣')).toBeNull();
    expect(screen.getByText(SAMPLE.arabic)).toBeOnTheScreen();
  });

  it('uses theme tokens rather than raw colours', () => {
    expect(rawColorLiteralsInFeature('src/features/prayer-guide/components/PrayerGuideTextCard.tsx')).toEqual([]);
  });
});
