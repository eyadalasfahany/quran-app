import { quranGlyphs } from '@/shared/ui/quran-glyphs';
import { Skia, type SkTypefaceFontProvider } from '@shopify/react-native-skia';
import { act, fireEvent } from '@testing-library/react-native';

import { themes } from '@/core/theme';

import { flatStyle, locales, renderUi } from '../../../../jest/render-ui';
import { resetSkiaCalls, skiaCalls } from '../../../../jest/skia-mock';

import { RecitedQuranText, splitRecitedText } from './RecitedQuranText';

// The Quran font provider is null unless a test sets one: the existing tests draw the plain path.
let mockProvider: SkTypefaceFontProvider | null = null;
jest.mock('../tajweed/quran-font-provider', () => ({ useQuranFontProvider: () => mockProvider }));

const colors = themes.light.colors;
const TEXT = 'بِسْمِ ٱللَّهِ  ٱلرَّحْمَٰنِ ٱلرَّحِيمِ';

describe('splitRecitedText', () => {
  it('does not count a waqf mark or ۞ standing as its own token, and keeps every byte', () => {
    // 2:2 in Tanzil's Uthmani text: the small high three dots (U+06DB) stand between the words.
    const text = 'ذَٰلِكَ ٱلْكِتَٰبُ لَا رَيْبَ ۛ فِيهِ ۛ هُدًى لِّلْمُتَّقِينَ';
    const pieces = splitRecitedText(text, 5);

    expect(pieces.find((piece) => piece.recited)?.text).toBe('فِيهِ');
    expect(pieces.map((piece) => piece.text).join('')).toBe(text);
  });

  it('keeps every character of the text when joined back', () => {
    const pieces = splitRecitedText(TEXT, 2);
    expect(pieces.map((piece) => piece.text).join('')).toBe(TEXT);
  });

  it('marks the word at the 1-based position among the words, not among the separators', () => {
    const recited = splitRecitedText(TEXT, 2).filter((piece) => piece.recited);
    expect(recited).toEqual([{ recited: true, separator: false, text: 'ٱللَّهِ' }]);
  });

  it('marks nothing when the position is past the last word', () => {
    expect(splitRecitedText(TEXT, 9).some((piece) => piece.recited)).toBe(false);
  });
});

describe('RecitedQuranText', () => {
  it('draws the text whole when there is no word position', async () => {
    const view = await renderUi(<RecitedQuranText activeWord={null} testID="q" text={TEXT} variant="quranReading" />);
    expect(view.getByText(quranGlyphs(TEXT))).toBeOnTheScreen();
    expect(view.queryByTestId('q-word')).toBeNull();
  });

  it('colours the tajweed runs when no word is recited, and draws the whole text', async () => {
    const view = await renderUi(
      <RecitedQuranText
        activeWord={null}
        tajweed={[{ colour: 'darkblue', end: 5, start: 0 }]}
        testID="q"
        text="alpha beta gamma"
        variant="quranReading"
      />,
    );

    expect(view.getByText('alpha')).toHaveStyle({ color: themes.light.tajweed.darkblue });
    expect(view.getByTestId('q')).toHaveTextContent('alpha beta gamma');
    expect(view.queryByTestId('q-word')).toBeNull();
  });

  it('draws the text plain when the tajweed runs are empty', async () => {
    const view = await renderUi(
      <RecitedQuranText activeWord={null} tajweed={[]} testID="q" text="alpha beta gamma" variant="quranReading" />,
    );

    expect(view.getByText('alpha beta gamma')).toBeOnTheScreen();
  });

  it('keeps the recited word in its own ink while the other words keep their tajweed colours', async () => {
    const view = await renderUi(
      <RecitedQuranText
        activeWord={2}
        tajweed={[
          { colour: 'darkblue', end: 5, start: 0 },
          { colour: 'green', end: 10, start: 6 },
        ]}
        testID="q"
        text="alpha beta gamma"
        variant="quranReading"
        wordMotion="span"
      />,
    );

    expect(view.getByTestId('q-word')).toHaveTextContent('beta');
    expect(view.getByTestId('q-word')).not.toHaveStyle({ color: themes.light.tajweed.green });
    expect(view.getByText('alpha')).toHaveStyle({ color: themes.light.tajweed.darkblue });
  });

  it.each(locales)('highlights the recited word on the brand surface (%s)', async (locale) => {
    const view = await renderUi(<RecitedQuranText activeWord={1} testID="q" text={TEXT} variant="quranReading" />, { locale });
    const word = view.getByTestId('q-word');
    expect(flatStyle(word.props.style)).toMatchObject({
      backgroundColor: colors.brandSurface,
      color: colors.onBrandSurface,
    });
    expect(word).toHaveTextContent(quranGlyphs('بِسْمِ'));
  });
});

/** Fires the probe widths (every token 100 wide), then the Text's single line that spans the whole text. */
function measure(view: Awaited<ReturnType<typeof renderUi>>, text: string) {
  const probes = view.queryAllByTestId(/^q-probe-/, { includeHiddenElements: true });
  for (const probe of probes) {
    fireEvent(probe, 'layout', { nativeEvent: { layout: { height: 20, width: 100, x: 0, y: 0 } } });
  }
  fireEvent(view.getByTestId('q'), 'textLayout', {
    nativeEvent: { lines: [{ ascender: 35, descender: -10, height: 50, text, width: 400, x: 0, y: 0 }] },
  });
}

describe('RecitedQuranText with wordMotion pill', () => {
  it('keeps the span marking as the fallback until the positions are measured', async () => {
    const view = await renderUi(<RecitedQuranText activeWord={1} testID="q" text={TEXT} variant="quranReading" wordMotion="pill" />);
    expect(view.queryByTestId('q-pill', { includeHiddenElements: true })).toBeNull();
    expect(flatStyle(view.getByTestId('q-word').props.style)).toMatchObject({ backgroundColor: colors.brandSurface });
  });

  it.each(locales)('draws the pill behind the text once measured, with no span wash (%s)', async (locale) => {
    const view = await renderUi(<RecitedQuranText activeWord={1} testID="q" text={TEXT} variant="quranReading" wordMotion="pill" />, { locale });
    await act(async () => {
      measure(view, TEXT);
    });

    expect(view.getByTestId('q-pill', { includeHiddenElements: true })).toBeOnTheScreen();
    expect(flatStyle(view.getByTestId('q-word').props.style).backgroundColor).toBeUndefined();
    expect(flatStyle(view.getByTestId('q-word').props.style)).toMatchObject({ color: colors.onBrandSurface });
    expect(view.getByTestId('q-word')).toHaveTextContent(quranGlyphs('بِسْمِ'));
  });

  it('keeps the Quran text as one Text, byte for byte', async () => {
    const view = await renderUi(<RecitedQuranText activeWord={2} testID="q" text={TEXT} variant="quranReading" wordMotion="pill" />);
    await act(async () => {
      measure(view, TEXT);
    });
    expect(view.getByText(quranGlyphs(TEXT))).toBeOnTheScreen();
  });

  it('still calls the caller\'s onTextLayout with the same event', async () => {
    const onTextLayout = jest.fn();
    const view = await renderUi(
      <RecitedQuranText activeWord={1} onTextLayout={onTextLayout} testID="q" text={TEXT} variant="quranReading" wordMotion="pill" />,
    );
    await act(async () => {
      measure(view, TEXT);
    });
    expect(onTextLayout).toHaveBeenCalledTimes(1);
    expect(onTextLayout.mock.calls[0][0].nativeEvent.lines[0].width).toBe(400);
  });

  it('moves a Focus-style background to the wrapper, not the Text', async () => {
    const view = await renderUi(
      <RecitedQuranText
        activeWord={1}
        style={{ backgroundColor: colors.highlightActive }}
        testID="q"
        text={TEXT}
        variant="quranFocus"
        wordMotion="pill"
      />,
    );
    await act(async () => {
      measure(view, TEXT);
    });
    expect(flatStyle(view.getByTestId('q', { includeHiddenElements: true }).props.style).backgroundColor).toBeUndefined();
    const wrapper = view.getByTestId('q-pill', { includeHiddenElements: true }).parent;
    expect(flatStyle(wrapper?.props.style).backgroundColor).toBe(colors.highlightActive);
  });

  it('ignores the pill when there is no word position', async () => {
    const view = await renderUi(<RecitedQuranText activeWord={null} testID="q" text={TEXT} variant="quranReading" wordMotion="pill" />);
    expect(view.getByText(quranGlyphs(TEXT))).toBeOnTheScreen();
    expect(view.queryByTestId('q-pill', { includeHiddenElements: true })).toBeNull();
  });

  it('keeps the span default unchanged when wordMotion is not set', async () => {
    const view = await renderUi(<RecitedQuranText activeWord={1} testID="q" text={TEXT} variant="quranReading" />);
    expect(view.queryByTestId('q-pill', { includeHiddenElements: true })).toBeNull();
    expect(flatStyle(view.getByTestId('q-word').props.style).backgroundColor).toBe(colors.brandSurface);
  });
});


describe('RecitedQuranText with the Quran font loaded', () => {
  const RUNS = [{ colour: 'darkblue' as const, end: 5, start: 0 }];

  beforeEach(() => {
    resetSkiaCalls();
    mockProvider = Skia.TypefaceFontProvider.Make() as unknown as SkTypefaceFontProvider;
  });

  afterEach(() => {
    mockProvider = null;
  });

  async function laidOut(ui: React.ReactElement) {
    const view = await renderUi(ui);
    const host = view.getByTestId('q').props as { onLayout: (event: unknown) => void };
    await act(async () => {
      host.onLayout({ nativeEvent: { layout: { height: 40, width: 400, x: 0, y: 0 } } });
    });
    return view;
  }

  it('draws a coloured ayah with Skia on both platforms', async () => {
    const view = await laidOut(
      <RecitedQuranText activeWord={2} tajweed={RUNS} testID="q" text="alpha beta gamma" variant="quranReading" />,
    );

    expect(view.getByTestId('q-canvas', { includeHiddenElements: true })).toBeOnTheScreen();
    expect(skiaCalls.some((call) => call.op === 'buildParagraph')).toBe(true);
    expect(view.queryByTestId('q-word')).toBeNull();
  });

  it('draws a coloured ayah with Skia in pill mode too', async () => {
    const view = await laidOut(
      <RecitedQuranText activeWord={2} tajweed={RUNS} testID="q" text="alpha beta gamma" variant="quranReading" wordMotion="pill" />,
    );

    expect(view.getByTestId('q-pill', { includeHiddenElements: true })).toBeOnTheScreen();
    expect(skiaCalls.some((call) => call.op === 'buildParagraph')).toBe(true);
  });

  it('draws a plain ayah with QuranText, not Skia, when there are no runs', async () => {
    const view = await renderUi(
      <RecitedQuranText activeWord={2} tajweed={[]} testID="q" text="alpha beta gamma" variant="quranReading" />,
    );

    expect(view.queryByTestId('q-canvas', { includeHiddenElements: true })).toBeNull();
    expect(skiaCalls.some((call) => call.op === 'buildParagraph')).toBe(false);
    expect(view.getByTestId('q-word')).toHaveTextContent('beta');
  });

  it('keeps the plain path while the font is not loaded', async () => {
    mockProvider = null;
    const view = await renderUi(
      <RecitedQuranText activeWord={2} tajweed={RUNS} testID="q" text="alpha beta gamma" variant="quranReading" />,
    );

    expect(view.queryByTestId('q-canvas', { includeHiddenElements: true })).toBeNull();
    expect(skiaCalls.some((call) => call.op === 'buildParagraph')).toBe(false);
    expect(view.getByText('alpha')).toHaveStyle({ color: themes.light.tajweed.darkblue });
  });
});

// Without a loaded font (Jest has none), a coloured ayah falls back to the plain Quran text, with the whole ayah in it.
describe('RecitedQuranText without a loaded Quran font', () => {
  it('draws the whole coloured ayah as plain Quran text, and no canvas', async () => {
    const view = await renderUi(
      <RecitedQuranText
        activeWord={null}
        testID="q"
        text={TEXT}
        tajweed={[{ colour: 'darkblue', end: 5, start: 0 }]}
        variant="quranReading"
      />,
    );

    expect(view.getByTestId('q')).toHaveTextContent(quranGlyphs(TEXT));
    expect(view.queryByTestId('q-canvas')).toBeNull();
  });
});
