import { screen, within } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';
import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import type { GuideText } from '@/features/prayer-guide/data/texts';

import { WorshipSaySection } from './WorshipSaySection';

// Placeholder words only: the section renders whatever texts it is given.
const TRANSLITERATION = 'FIXTURE transliteration 1';
const FIXTURE_TEXT: GuideText = {
  arabic: 'نص تجريبي ١ — ليس ذكرًا',
  transliteration: TRANSLITERATION,
  translation: 'FIXTURE translation 1',
  times: 2,
  source: 'hisn',
  hisnNumber: null,
  duaId: null,
};
const SECOND_TEXT: GuideText = { ...FIXTURE_TEXT, arabic: 'نص تجريبي ٢ — ليس ذكرًا', transliteration: 'FIXTURE 2', times: null };

describe('WorshipSaySection', () => {
  it('shows the say label and a card for each text, in order', async () => {
    await renderUi(<WorshipSaySection texts={[FIXTURE_TEXT, SECOND_TEXT]} />);

    expect(screen.getByText('قل')).toBeOnTheScreen();
    expect(screen.getByTestId('worship-say-0')).toBeOnTheScreen();
    expect(screen.getByTestId('worship-say-1')).toBeOnTheScreen();
    expect(within(screen.getByTestId('worship-say-0')).getByText(FIXTURE_TEXT.arabic)).toBeOnTheScreen();
    expect(within(screen.getByTestId('worship-say-1')).getByText(SECOND_TEXT.arabic)).toBeOnTheScreen();
  });

  it('shows the English label and the transliteration in English', async () => {
    await renderUi(<WorshipSaySection texts={[FIXTURE_TEXT]} />, { locale: 'en' });

    expect(screen.getByText('Say')).toBeOnTheScreen();
    expect(screen.getByText(TRANSLITERATION)).toBeOnTheScreen();
  });

  it('keeps the transliteration out of the Arabic interface', async () => {
    await renderUi(<WorshipSaySection texts={[FIXTURE_TEXT]} />);

    expect(screen.queryByText(TRANSLITERATION)).toBeNull();
  });

  it('uses the testID it is given', async () => {
    await renderUi(<WorshipSaySection texts={[FIXTURE_TEXT]} testID="fixture-say" />);

    expect(screen.getByTestId('fixture-say')).toBeOnTheScreen();
    expect(screen.getByTestId('fixture-say-0')).toBeOnTheScreen();
  });

  it('shows nothing but the label for an empty list', async () => {
    await renderUi(<WorshipSaySection texts={[]} />);

    expect(screen.getByText('قل')).toBeOnTheScreen();
    expect(screen.queryByTestId('worship-say-0')).toBeNull();
  });

  it('uses theme tokens rather than raw colours', () => {
    expect(rawColorLiteralsInFeature('src/features/worship-guide/components/WorshipSaySection.tsx')).toEqual([]);
  });
});
