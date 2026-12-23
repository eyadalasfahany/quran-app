import { quranGlyphs } from '@/shared/ui/quran-glyphs';
import { fireEvent, within } from '@testing-library/react-native';
import { View } from 'react-native';

import { themes } from '@/core/theme';

import { openReaderTestContent } from '../../../../jest/reader-test-db';
import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { flatStyle, locales, renderUi } from '../../../../jest/render-ui';
import { getVerseByKey } from '../data/verses';
import { ReadingAyahRow } from './ReadingAyahRow';
import { setWindowSize, resetWindowSize } from '../../../../jest/window-size';
import { useReaderSettings } from '../settings';

const colors = themes.light.colors;

describe('ReadingAyahRow', () => {
  it('renders 2:255 Uthmani text byte for byte', async () => {
    const { executor } = await openReaderTestContent();
    const verse = getVerseByKey(executor, '2:255');
    expect(verse).toBeDefined();

    const view = await renderUi(
      <ReadingAyahRow
        fontScale={1}
        onPress={() => undefined}
        testID="row"
        textImlaei={verse!.textImlaei}
        textUthmani={verse!.textUthmani}
        verseNumber={255}
      />,
    );

    expect(view.getByText(quranGlyphs(verse!.textUthmani))).toBeOnTheScreen();
  });

  it('draws the buffering ring on its own ayah play only while that ayah starts', async () => {
    const view = await renderUi(
      <ReadingAyahRow
        audioAvailable
        fontScale={1}
        onPress={() => undefined}
        starting
        testID="row"
        textImlaei={null}
        textUthmani="نص"
        verseNumber={3}
      />,
      { locale: 'en' },
    );

    expect(view.getByTestId('row-header-play-ring', { includeHiddenElements: true })).toBeTruthy();
    expect(view.getByRole('button', { name: 'Pause' }).props.accessibilityState).toMatchObject({ busy: true });
  });

  it.each(locales)('uses the Imla\'i text in the accessibility label (%s)', async (locale) => {
    const view = await renderUi(
      <ReadingAyahRow
        onPress={() => undefined}
        testID="row"
        textImlaei="الله لا إله إلا هو"
        textUthmani="ٱللَّهُ لَآ إِلَـٰهَ إِلَّا هُوَ"
        verseNumber={255}
      />,
      { locale },
    );

    const label =
      locale === 'ar' ? 'الله لا إله إلا هو الآية ٢٥٥' : 'الله لا إله إلا هو Ayah 255';
    expect(view.getByLabelText(label)).toBeOnTheScreen();
  });

  function quranBlockStyle(view: Awaited<ReturnType<typeof renderUi>>) {
    const text = view.getByText('ٱللَّهُ');
    expect(text.parent).toBeDefined();
    return flatStyle(text.parent!.props.style);
  }

  it.each(locales)('highlighted only: fills with the colour and no brand rule (%s)', async (locale) => {
    const view = await renderUi(
      <ReadingAyahRow highlightColor="rose" onPress={() => undefined} testID="row" textImlaei="text" textUthmani="ٱللَّهُ" verseNumber={1} />,
      { locale },
    );
    expect(quranBlockStyle(view)).toMatchObject({ backgroundColor: colors.highlightRose, borderStartWidth: 0 });
  });

  it('closes the row with a hairline divider', async () => {
    const view = await renderUi(
      <ReadingAyahRow onPress={() => undefined} testID="row" textImlaei="text" textUthmani="ٱللَّهُ" verseNumber={1} />,
    );

    expect(flatStyle(view.getByTestId('row-divider', { includeHiddenElements: true }).props.style)).toMatchObject({
      backgroundColor: colors.line,
      height: themes.light.stroke.hairline,
      marginTop: themes.light.space[4],
    });
  });

  it('shows the active wash when recited', async () => {
    const view = await renderUi(
      <ReadingAyahRow onPress={() => undefined} recited testID="row" textImlaei="text" textUthmani="ٱللَّهُ" verseNumber={1} />,
    );
    expect(quranBlockStyle(view)).toMatchObject({
      backgroundColor: colors.highlightActive,
      borderStartColor: colors.brand,
    });
  });

  it('draws a gold margin rule when khatma marked and not active', async () => {
    const view = await renderUi(
      <ReadingAyahRow khatmaMarked onPress={() => undefined} testID="row" textImlaei="text" textUthmani="ٱللَّهُ" verseNumber={1} />,
    );
    expect(quranBlockStyle(view)).toMatchObject({
      borderStartColor: colors.gold,
      borderStartWidth: themes.light.stroke.activeRule,
    });
  });

  it('prefers the brand rule when khatma marked and recited', async () => {
    const view = await renderUi(
      <ReadingAyahRow khatmaMarked onPress={() => undefined} recited testID="row" textImlaei="text" textUthmani="ٱللَّهُ" verseNumber={1} />,
    );
    expect(quranBlockStyle(view)).toMatchObject({ borderStartColor: colors.brand });
  });

  it.each(locales)('appends the khatma label to the accessibility label (%s)', async (locale) => {
    const view = await renderUi(
      <ReadingAyahRow khatmaMarked onPress={() => undefined} testID="row" textImlaei="text" textUthmani="ٱللَّهُ" verseNumber={1} />,
      { locale },
    );
    const suffix = locale === 'ar' ? 'موضع الختمة' : 'Khatma position';
    expect(view.getByRole('button', { name: new RegExp(suffix) })).toBeOnTheScreen();
  });

  it('fills from the highlight token and names the colour for screen readers', async () => {
    const view = await renderUi(
      <ReadingAyahRow
        highlightColor="gold"
        onPress={() => undefined}
        testID="row"
        textImlaei="text"
        textUthmani="ٱللَّهُ"
        verseNumber={1}
      />,
    );
    expect(quranBlockStyle(view)).toMatchObject({
      backgroundColor: colors.highlightGold,
      borderStartColor: 'transparent',
    });
    expect(view.getByRole('button', { name: 'text الآية ١ تظليل ذهبي' })).toBeOnTheScreen();
  });

  it('calls onLongPress for ayah actions', async () => {
    const onLongPress = jest.fn();
    const view = await renderUi(
      <ReadingAyahRow
        onLongPress={onLongPress}
        onPress={() => undefined}
        testID="row"
        textImlaei="text"
        textUthmani="ٱللَّهُ"
        verseNumber={1}
      />,
    );

    await fireEvent(view.getByTestId('row'), 'longPress');
    expect(onLongPress).toHaveBeenCalledTimes(1);
  });

  it.each(locales)('lays Quran text out right to left whatever the locale (%s)', async (locale) => {
    const view = await renderUi(
      <ReadingAyahRow onPress={() => undefined} testID="row" textImlaei="text" textUthmani="ٱللَّهُ" verseNumber={1} />,
      { locale },
    );

    expect(flatStyle(view.getByText('ٱللَّهُ').props.style)).toMatchObject({
      direction: 'ltr',
      textAlign: 'right',
      writingDirection: 'rtl',
    });
  });

  it('calls onPress on the text and onOpenActions from the marker', async () => {
    const onPress = jest.fn();
    const onOpenActions = jest.fn();
    const view = await renderUi(
      <ReadingAyahRow
        onOpenActions={onOpenActions}
        onPress={onPress}
        testID="row"
        textImlaei="text"
        textUthmani="ٱللَّهُ"
        verseNumber={1}
      />,
    );

    await fireEvent.press(view.getByTestId('row'));
    expect(onPress).toHaveBeenCalledTimes(1);
    await fireEvent.press(view.getByTestId('row-header-marker'));
    expect(onOpenActions).toHaveBeenCalledTimes(1);
  });

  it('keeps the header buttons outside the text control, so each is reachable on its own', async () => {
    const view = await renderUi(
      <ReadingAyahRow
        onOpenActions={() => undefined}
        onOpenTafsir={() => undefined}
        onPress={() => undefined}
        testID="row"
        textImlaei="text"
        textUthmani="ٱللَّهُ"
        verseNumber={1}
      />,
    );

    const text = view.getByTestId('row');
    expect(within(text).queryByRole('button', { name: 'التفسير' })).toBeNull();
    expect(view.getByRole('button', { name: 'التفسير' })).toBeOnTheScreen();
    expect(view.getByRole('button', { name: 'المزيد' })).toBeOnTheScreen();
  });

  it('renders inline tafsir between the ayah text and the divider', async () => {
    const view = await renderUi(
      <ReadingAyahRow
        inlineTafsir={<View testID="inline-slot" />}
        onPress={() => undefined}
        testID="row"
        textImlaei="text"
        textUthmani="ٱللَّهُ"
        verseNumber={1}
      />,
    );

    expect(view.getByTestId('inline-slot')).toBeOnTheScreen();
  });

  it('opens tafsir from the header tafsir button', async () => {
    const onOpenTafsir = jest.fn();
    const view = await renderUi(
      <ReadingAyahRow
        onOpenActions={() => undefined}
        onOpenTafsir={onOpenTafsir}
        onPress={() => undefined}
        testID="row"
        textImlaei="text"
        textUthmani="ٱللَّهُ"
        verseNumber={1}
      />,
    );

    await fireEvent.press(view.getByRole('button', { name: 'التفسير' }));
    expect(onOpenTafsir).toHaveBeenCalledTimes(1);
  });

  it('pads the row 14 pt above the header and 16 pt above the hairline', async () => {
    const view = await renderUi(
      <ReadingAyahRow onPress={() => undefined} testID="row" textImlaei="text" textUthmani="ٱللَّهُ" verseNumber={1} />,
    );

    expect(flatStyle(view.getByTestId('row-header').parent!.props.style)).toMatchObject({ paddingTop: 14 });
    expect(flatStyle(view.getByTestId('row-divider', { includeHiddenElements: true }).props.style).marginTop).toBe(
      themes.light.space[4],
    );
  });

  it('has no raw colour literals', () => {
    expect(rawColorLiteralsInFeature('src/features/reader/components/ReadingAyahRow.tsx')).toEqual([]);
  });
});

describe('ReadingAyahRow recitation', () => {
  const props = { onPress: () => undefined, textImlaei: 'text', testID: 'row', textUthmani: 'ٱللَّهُ لَآ', verseNumber: 1 };

  function quranBlock(view: Awaited<ReturnType<typeof renderUi>>) {
    return flatStyle(view.getByText('ٱللَّهُ لَآ').parent!.props.style);
  }

  it('shows pause on the recited ayah while playing, and forwards the press', async () => {
    const onPlay = jest.fn();
    const view = await renderUi(
      <ReadingAyahRow audioAvailable onPlay={onPlay} playing recited textImlaei="x" textUthmani="x" verseNumber={1} />,
      { locale: 'en' },
    );

    await fireEvent.press(view.getByRole('button', { name: 'Pause' }));
    expect(onPlay).toHaveBeenCalledTimes(1);
  });

  it('the recited ayah gets the neutral wash, the brand rule and the recited hint', async () => {
    const view = await renderUi(<ReadingAyahRow {...props} recited />);
    expect(quranBlock(view)).toMatchObject({
      backgroundColor: colors.highlightActive,
      borderStartColor: colors.brand,
      borderStartWidth: themes.light.stroke.activeRule,
    });
    const row = view.getByRole('button', { name: 'text الآية ١' });
    expect(row.props.accessibilityState).toMatchObject({ selected: true });
    expect(row.props.accessibilityHint).toBe('يُتلى الآن');
  });

  it('a user colour still fills the recited ayah', async () => {
    const view = await renderUi(<ReadingAyahRow {...props} highlightColor="green" recited />);
    expect(quranBlock(view)).toMatchObject({ backgroundColor: colors.highlightGreen, borderStartColor: colors.brand });
  });

  it('an ayah that is not recited has no hint', async () => {
    const view = await renderUi(<ReadingAyahRow {...props} />);
    expect(view.getByRole('button', { name: 'text الآية ١' }).props.accessibilityHint).toBeUndefined();
  });

  it('the play button calls onPlay when a reciter is available', async () => {
    const onPlay = jest.fn();
    const view = await renderUi(<ReadingAyahRow {...props} audioAvailable onPlay={onPlay} />);
    fireEvent.press(view.getByTestId('row-header-play'));
    expect(onPlay).toHaveBeenCalledTimes(1);
  });

  it('the play button is disabled, with the hint, while no reciter is available', async () => {
    const onPlay = jest.fn();
    const view = await renderUi(<ReadingAyahRow {...props} audioAvailable={false} onPlay={onPlay} />, { locale: 'en' });
    const play = view.getByTestId('row-header-play');
    expect(play.props.accessibilityState).toMatchObject({ disabled: true });
    expect(play.props.accessibilityHint).toBe("Recitation isn't available yet");
    fireEvent.press(play);
    expect(onPlay).not.toHaveBeenCalled();
  });
});

describe('ReadingAyahRow place and pressed wash', () => {
  function row(props: Partial<React.ComponentProps<typeof ReadingAyahRow>>) {
    return (
      <ReadingAyahRow
        onPress={() => undefined}
        testID="row"
        textImlaei="text"
        textUthmani="ٱللَّهُ"
        verseNumber={1}
        {...props}
      />
    );
  }

  function quranStyle(view: Awaited<ReturnType<typeof renderUi>>) {
    return flatStyle(view.getByText('ٱللَّهُ').parent!.props.style);
  }

  it.each(locales)('washes the continue-reading ayah grey with no brand rule (%s)', async (locale) => {
    const view = await renderUi(row({ placeMarked: true }), { locale });
    expect(quranStyle(view)).toMatchObject({ backgroundColor: colors.highlightActive, borderStartWidth: 0 });
    expect(view.getByTestId('row').props.accessibilityState).toMatchObject({ selected: false });
  });

  it.each(locales)('washes the pressed ayah grey and marks it selected (%s)', async (locale) => {
    const view = await renderUi(row({ pressed: true }), { locale });
    expect(quranStyle(view)).toMatchObject({ backgroundColor: colors.highlightActive });
    expect(view.getByTestId('row').props.accessibilityState).toMatchObject({ selected: true });
  });

  it('keeps the transparent background when neither place nor pressed', async () => {
    const view = await renderUi(row({}));
    expect(quranStyle(view)).toMatchObject({ backgroundColor: 'transparent' });
  });

  it('lets the reader’s own highlight colour win over the grey', async () => {
    const view = await renderUi(row({ highlightColor: 'rose', pressed: true, placeMarked: true }));
    expect(quranStyle(view)).toMatchObject({ backgroundColor: colors.highlightRose });
  });

  it('shows a rub-end margin mark on the start edge when requested', async () => {
    const view = await renderUi(row({ rubEndKind: 'rub', testID: 'row' }), { locale: 'ar' });
    expect(view.getByTestId('row-rub-end')).toBeOnTheScreen();
    expect(view.getByLabelText('الربع')).toBeOnTheScreen();
    expect(view.getByTestId('row-container')).toHaveStyle({ alignItems: 'flex-start', flexDirection: 'row' });
  });

  // Regression (device, Dec 2026): without a rub-end mark the column shrank to its text, so the divider stopped short
  // and play, tafsir and more sat beside the ayah number instead of at the end of the row.
  it.each(['ar', 'en'] as const)('stretches the ayah column the full width without a rub-end mark in %s', async (locale) => {
    const view = await renderUi(row({ testID: 'row' }), { locale });
    expect(view.getByTestId('row-container')).toHaveStyle({ alignItems: 'stretch' });
    expect(view.getByTestId('row-header')).toHaveStyle({ justifyContent: 'space-between' });
  });
});

// The windows the Reading and Focus rows are drawn in: a portrait and a landscape phone, and an iPad in both orientations.
const WINDOWS = [
  ['portrait phone', 390, 844],
  ['landscape phone', 844, 390],
  ['iPad portrait', 834, 1194],
  ['iPad landscape', 1194, 834],
] as const;

// The whole ayah appears in every window, with the tajweed colours on and off (the ayah must never be cut or missing).
describe('ReadingAyahRow draws the whole ayah in every window', () => {
  afterEach(() => {
    resetWindowSize();
    useReaderSettings.setState({ tajweed: false });
  });

  it.each(WINDOWS.flatMap(([name, width, height]) => [false, true].map((tajweed) => [name, tajweed, width, height] as const)))(
    'draws 2:255 whole in the %s window, tajweed %s',
    async (_name, tajweed, width, height) => {
      setWindowSize(width, height);
      useReaderSettings.setState({ tajweed });
      const { executor } = await openReaderTestContent();
      const verse = getVerseByKey(executor, '2:255');
      expect(verse).toBeDefined();

      const view = await renderUi(
        <ReadingAyahRow
          fontScale={1}
          onPress={() => undefined}
          testID="row"
          textImlaei={verse!.textImlaei}
          textUthmani={verse!.textUthmani}
          verseNumber={255}
        />,
      );

      const drawn = quranGlyphs(verse!.textUthmani);
      expect(view.getByText(drawn).props.children).toBe(drawn);
    },
  );
});
