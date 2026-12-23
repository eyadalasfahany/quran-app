import { Skia, type SkTypefaceFontProvider } from '@shopify/react-native-skia';
import { act } from '@testing-library/react-native';

import { themes } from '@/core/theme';

import { flatStyle, locales, renderUi } from '../../../../jest/render-ui';
import { featureComponentLiterals } from '../../../../jest/ui-source';
import { resetSkiaCalls, skiaCalls } from '../../../../jest/skia-mock';

import { quranGlyphs } from '@/shared/ui/quran-glyphs';

import { SkiaQuranText, type SkiaQuranTextProps } from './SkiaQuranText';

const colors = themes.light.colors;
const TEXT = 'alpha beta gamma delta epsilon zeta';
// The canvas and the placeholder sit under a hidden view, so queries include hidden elements.
const HIDDEN = { includeHiddenElements: true } as const;
const provider = Skia.TypefaceFontProvider.Make() as unknown as SkTypefaceFontProvider;

// Lays the wrapper out at `width`, as the native layout event does.
async function layOut(view: { getByTestId: (id: string) => { props: unknown } }, testID: string, width: number) {
  const host = view.getByTestId(testID).props as { onLayout: (event: unknown) => void };
  await act(async () => {
    host.onLayout({ nativeEvent: { layout: { height: 40, width, x: 0, y: 0 } } });
  });
}

function ayah(props: Partial<SkiaQuranTextProps> = {}) {
  return (
    <SkiaQuranText
      activeWord={null}
      provider={provider}
      tajweed={[]}
      testID="s"
      text={TEXT}
      variant="quranReading"
      {...props}
    />
  );
}

// The spans the Skia paragraph was built with, in order, with their colours. Plain neighbours merge into one span, so a
// word is found by the span that contains it.
function drawnSpans(word: string) {
  return skiaCalls.filter((call) => call.op === 'addText' && String(call.text).includes(word));
}

beforeEach(() => {
  resetSkiaCalls();
});

describe('SkiaQuranText', () => {
  it.each(locales)('draws the ayah in one Skia paragraph, labelled on the wrapper (%s)', async (locale) => {
    const view = await renderUi(
      ayah({ accessibilityHint: 'hint', accessibilityLabel: 'ayah label', accessibilityRole: 'text' }),
      { locale },
    );
    await layOut(view, 's', 400);

    expect(view.getByLabelText('ayah label')).toBeOnTheScreen();
    expect(view.getByTestId('s')).toHaveProp('accessibilityHint', 'hint');
    expect(view.getByTestId('s-canvas', { includeHiddenElements: true })).toBeOnTheScreen();
    expect(skiaCalls.some((call) => call.op === 'buildParagraph')).toBe(true);
    expect(skiaCalls).toContainEqual(expect.objectContaining({ op: 'layout', width: 400 }));
  });

  it('hides the canvas from screen readers', async () => {
    const view = await renderUi(ayah());
    await layOut(view, 's', 400);

    // The default query skips elements hidden from accessibility, so the canvas is not found by it.
    expect(view.queryByTestId('s-canvas')).toBeNull();
    expect(view.getByTestId('s-canvas', { includeHiddenElements: true })).toBeOnTheScreen();
  });

  it('does not draw before the width is known, holding the row height with invisible plain text', async () => {
    const view = await renderUi(ayah());

    expect(view.queryByTestId('s-canvas', { includeHiddenElements: true })).toBeNull();
    expect(view.getByTestId('s-placeholder', { includeHiddenElements: true })).toBeOnTheScreen();
    expect(view.queryByTestId('s-placeholder')).toBeNull();

    await layOut(view, 's', 400);
    expect(view.queryByTestId('s-placeholder', { includeHiddenElements: true })).toBeNull();
  });

  it('calls onTextLayout with the lines, each line its own text, and only when they change', async () => {
    const onTextLayout = jest.fn();
    const view = await renderUi(ayah({ onTextLayout }));
    await layOut(view, 's', 400);

    expect(onTextLayout).toHaveBeenCalledTimes(1);
    const { lines } = onTextLayout.mock.calls[0]?.[0].nativeEvent as { lines: { text: string; x: number; y: number; height: number; width: number }[] };
    expect(lines.map((line) => line.text)).toEqual([TEXT.slice(0, 20), TEXT.slice(20)]);
    expect(lines[0]).toMatchObject({ height: 26, width: 200, x: 0, y: 0 });
    expect(lines[1]).toMatchObject({ y: 26 });

    await layOut(view, 's', 400);
    expect(onTextLayout).toHaveBeenCalledTimes(1);
  });

  it('marks the recited word with the span wash in span mode', async () => {
    const view = await renderUi(ayah({ activeWord: 2 }));
    await layOut(view, 's', 400);

    const word = drawnSpans('beta').at(-1);
    expect(word).toMatchObject({ background: colors.brandSurface, color: colors.onBrandSurface });
    expect(drawnSpans('alpha').at(-1)).toMatchObject({ background: null, color: colors.ink });
  });

  it('draws the pill behind the recited word in pill mode, with the word in brand ink once it arrives', async () => {
    const view = await renderUi(ayah({ activeWord: 2, wordMotion: 'pill' }));
    await layOut(view, 's', 400);

    expect(view.getByTestId('s-pill', { includeHiddenElements: true })).toBeOnTheScreen();
    const word = drawnSpans('beta').at(-1);
    expect(word).toMatchObject({ background: null, color: colors.onBrandSurface });
  });

  it('draws no marking when no word is recited', async () => {
    const view = await renderUi(ayah({ activeWord: null, wordMotion: 'pill' }));
    await layOut(view, 's', 400);

    expect(view.queryByTestId('s-pill', { includeHiddenElements: true })).toBeNull();
    expect(drawnSpans('beta').at(-1)).toMatchObject({ background: null, color: colors.ink });
  });

  it('turns the calt feature off only for the spans a run cuts through the Allah glyph', async () => {
    // "lam lam shadda fatha heh" is one ligature in the Hafs font; the run starts on its second lam.
    const text = 'a \u0644\u0644\u0651\u064E\u0647 b';
    const view = await renderUi(ayah({ tajweed: [{ colour: 'gold', end: 6, start: 3 }], text }));
    await layOut(view, 's', 300);

    // The spans of the last paragraph built: each addText with whether its style turns calt off.
    let style: unknown = null;
    let pending: { text: string; calt: boolean }[] = [];
    let lastSpans: { text: string; calt: boolean }[] = [];
    for (const call of skiaCalls) {
      if (call.op === 'pushStyle') {
        style = call.style;
      }
      if (call.op === 'addText') {
        pending.push({ calt: JSON.stringify(style).includes('"name":"calt"'), text: String(call.text) });
      }
      if (call.op === 'buildParagraph') {
        lastSpans = pending;
        pending = [];
      }
    }
    expect(lastSpans.filter((span) => span.calt).map((span) => span.text).join('')).toBe(
      '\u0644\u0644\u0651\u064E\u0647',
    );
    expect(lastSpans.filter((span) => !span.calt).map((span) => span.text).join('')).toBe('a  b');
  });

  it('colours the tajweed runs in their palette colours', async () => {
    const view = await renderUi(ayah({ tajweed: [{ colour: 'darkblue', end: 5, start: 0 }] }));
    await layOut(view, 's', 400);

    expect(drawnSpans('alpha').at(-1)).toMatchObject({ color: themes.light.tajweed.darkblue });
  });

  it('sends its picture to the canvas again once on screen and after a page turn settles', async () => {
    jest.useFakeTimers();
    try {
      const view = await renderUi(ayah());
      await layOut(view, 's', 400);
      skiaCalls.length = 0;
      await act(async () => {
        jest.advanceTimersByTime(20);
      });
      const afterFrame = skiaCalls.filter((call) => call.op === 'Paragraph').length;
      await act(async () => {
        jest.advanceTimersByTime(1000);
      });

      // Each pass draws the paragraph anew (its key changes), so the canvas records and sends its picture again.
      expect(afterFrame).toBeGreaterThan(0);
      expect(skiaCalls.filter((call) => call.op === 'Paragraph').length).toBeGreaterThan(afterFrame);
    } finally {
      jest.useRealTimers();
    }
  });

  it('stretches to its row, so a parent that centres its children still gives it a width', async () => {
    const view = await renderUi(ayah());

    expect(flatStyle(view.getByTestId('s').props.style).alignSelf).toBe('stretch');
  });

  it('passes its style background to the wrapper, not the paragraph', async () => {
    const view = await renderUi(ayah({ style: { backgroundColor: colors.surface } }));

    expect(flatStyle(view.getByTestId('s').props.style).backgroundColor).toBe(colors.surface);
  });

  it('uses no raw colour literals', () => {
    expect(featureComponentLiterals('features/reader/components/SkiaQuranText.tsx')).toEqual([]);
  });
});

// The whole ayah is always on screen: before the width is known it is the invisible placeholder, then the canvas.
describe('the ayah always appears', () => {
  it('holds the whole ayah in the placeholder until the width is known, then draws the canvas with height', async () => {
    const view = await renderUi(ayah({ tajweed: [{ colour: 'darkblue', end: 5, start: 0 }] }));

    expect(view.getByTestId('s-placeholder', HIDDEN).props.children).toBe(quranGlyphs(TEXT));
    expect(view.queryByTestId('s-canvas', HIDDEN)).toBeNull();

    await layOut(view, 's', 400);

    expect(view.getByTestId('s-canvas', HIDDEN)).toBeOnTheScreen();
    expect(flatStyle(view.getByTestId('s-canvas', HIDDEN).props.style).height).toBeGreaterThan(0);
  });

  it('rebuilds the paragraph for each width through a rotation, and the canvas stays', async () => {
    const view = await renderUi(ayah());
    await layOut(view, 's', 340);
    resetSkiaCalls();

    await layOut(view, 's', 700);
    await layOut(view, 's', 340);

    expect(view.getByTestId('s-canvas', HIDDEN)).toBeOnTheScreen();
    expect(skiaCalls.filter((call) => call.op === 'layout').map((call) => call.width)).toEqual([700, 340]);
    expect(skiaCalls.filter((call) => call.op === 'buildParagraph').length).toBeGreaterThanOrEqual(2);
  });

  it('still redraws the picture after mount, as the canvas did before', async () => {
    jest.useFakeTimers();
    try {
      const view = await renderUi(ayah());
      await layOut(view, 's', 400);
      resetSkiaCalls();
      await act(async () => {
        jest.advanceTimersByTime(20);
      });
      const afterFrame = skiaCalls.filter((call) => call.op === 'Paragraph').length;
      await act(async () => {
        jest.advanceTimersByTime(1000);
      });

      expect(afterFrame).toBeGreaterThan(0);
      expect(skiaCalls.filter((call) => call.op === 'Paragraph').length).toBeGreaterThan(afterFrame);
    } finally {
      jest.useRealTimers();
    }
  });
});
