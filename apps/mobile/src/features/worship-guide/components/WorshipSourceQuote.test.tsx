import { screen } from '@testing-library/react-native';

import { flatStyle, renderUi } from '../../../../jest/render-ui';
import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import type { SourcePage, SourcePassage } from '../data/sourceTexts';

import { WorshipSourceQuote } from './WorshipSourceQuote';

// Placeholder words only: the component renders whatever passages and page it is given.
const PASSAGES: readonly SourcePassage[] = [{ arabic: 'FIXTURE quote 1 — not a ruling' }];
const SOURCE: SourcePage = { title: 'FIXTURE page title', url: 'https://example.invalid/fixture' };

describe('WorshipSourceQuote', () => {
  it('shows the Arabic and the source line with the page title', async () => {
    await renderUi(<WorshipSourceQuote passages={PASSAGES} source={SOURCE} />);

    expect(screen.getByText('FIXTURE quote 1 — not a ruling')).toBeOnTheScreen();
    expect(screen.getByText('المصدر: ابن باز، «FIXTURE page title»، موقع الشيخ ابن باز')).toBeOnTheScreen();
    expect(screen.queryByText('Arabic source text')).toBeNull();
  });

  it('shows the source line in English with the page title and the Arabic note', async () => {
    await renderUi(<WorshipSourceQuote passages={PASSAGES} source={SOURCE} />, { locale: 'en' });

    expect(screen.getByText('Source: Ibn Baz, “FIXTURE page title” (binbaz.org.sa)')).toBeOnTheScreen();
    expect(screen.getByText('Arabic source text')).toBeOnTheScreen();
  });

  it('sets the Arabic to right-to-left writing with the body line height', async () => {
    await renderUi(<WorshipSourceQuote passages={PASSAGES} source={SOURCE} />);

    const style = flatStyle(screen.getByTestId('worship-source-quote-arabic-0').props.style);
    expect(style.writingDirection).toBe('rtl');
    expect(style.lineHeight).toBe(28);
  });

  it('draws the brand bar on the start edge', async () => {
    await renderUi(<WorshipSourceQuote passages={PASSAGES} source={SOURCE} />);

    const bar = flatStyle(screen.getByTestId('worship-source-quote-bar').props.style);
    expect(bar.start).toBe(0);
    expect(bar.top).toBe(14);
    expect(bar.bottom).toBe(14);
    expect(bar.width).toBe(3);
  });

  it('uses the testID it is given', async () => {
    await renderUi(<WorshipSourceQuote passages={PASSAGES} source={SOURCE} testID="fixture-quote" />);

    expect(screen.getByTestId('fixture-quote')).toBeOnTheScreen();
  });

  it('uses theme tokens rather than raw colours', () => {
    expect(rawColorLiteralsInFeature('src/features/worship-guide/components/WorshipSourceQuote.tsx')).toEqual([]);
  });
});
