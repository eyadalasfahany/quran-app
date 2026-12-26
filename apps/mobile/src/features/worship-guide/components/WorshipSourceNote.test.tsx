import { screen } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';
import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import type { SourcePage } from '../data/sourceTexts';

import { WorshipSourceNote } from './WorshipSourceNote';

// Placeholder words only: the note renders whatever page it is given.
const SOURCE: SourcePage = { title: 'FIXTURE page title', url: 'https://example.invalid/fixture' };

describe('WorshipSourceNote', () => {
  it('shows the source line with the page title in Arabic, without the English note', async () => {
    await renderUi(<WorshipSourceNote source={SOURCE} />);

    expect(screen.getByTestId('worship-source-note')).toBeOnTheScreen();
    expect(screen.getByText('المصدر: ابن باز، «FIXTURE page title»، موقع الشيخ ابن باز')).toBeOnTheScreen();
    expect(screen.queryByText('Arabic source text')).toBeNull();
  });

  it('shows the Arabic note and the source line in English', async () => {
    await renderUi(<WorshipSourceNote source={SOURCE} />, { locale: 'en' });

    expect(screen.getByText('Arabic source text')).toBeOnTheScreen();
    expect(screen.getByText('Source: Ibn Baz, “FIXTURE page title” (binbaz.org.sa)')).toBeOnTheScreen();
  });

  it('uses the testID it is given', async () => {
    await renderUi(<WorshipSourceNote source={SOURCE} testID="fixture-note" />);

    expect(screen.getByTestId('fixture-note')).toBeOnTheScreen();
  });

  it('uses theme tokens rather than raw colours', () => {
    expect(rawColorLiteralsInFeature('src/features/worship-guide/components/WorshipSourceNote.tsx')).toEqual([]);
  });
});
