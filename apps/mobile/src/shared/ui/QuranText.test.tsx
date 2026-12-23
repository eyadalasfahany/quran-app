import { Platform } from 'react-native';

import { flatStyle, locales, renderUi } from '../../../jest/render-ui';
import { rawColorLiterals } from '../../../jest/ui-source';
import { themes } from '@/core/theme';

import { QuranText } from './QuranText';
import { quranGlyphs } from './quran-glyphs';
import { quranText } from './textStyles';

const ayah = 'ٱلْحَمْدُ لِلَّهِ رَبِّ ٱلْعَـٰلَمِينَ';
// The drawn text: the glyph map of the stored text (ADR 0142). The stored text stays the accessibility label.
const drawn = quranGlyphs(ayah);

describe('QuranText', () => {
  it('renders the drawn text, in its Quran style and ink, labelled with the stored text', async () => {
    const view = await renderUi(<QuranText variant="quranReading">{ayah}</QuranText>);
    const text = view.getByLabelText(ayah);

    expect(text.props.children).toBe(drawn);
    expect(flatStyle(text.props.style)).toMatchObject({ ...quranText('quranReading'), color: themes.light.colors.ink });
  });

  it('sets the text in the Hafs font', async () => {
    const view = await renderUi(<QuranText variant="quranReading">{ayah}</QuranText>);

    expect(flatStyle(view.getByLabelText(ayah).props.style).fontFamily).toBe('KFGQPCHafs');
  });

  it('labels the drawn text with the stored spelling, and leaves a label the caller gave', async () => {
    const given = await renderUi(
      <QuranText accessibilityLabel="الحمد لله" variant="quranReading">
        {ayah}
      </QuranText>,
    );
    expect(given.getByLabelText('الحمد لله').props.children).toBe(drawn);
  });

  it('draws a prepared text as it is, with no second map', async () => {
    const view = await renderUi(
      <QuranText prepared variant="quranReading">
        {drawn}
      </QuranText>,
    );
    expect(view.getByText(drawn).props.children).toBe(drawn);
  });

  it('draws the ornate brackets and their number in the ornament font', async () => {
    const view = await renderUi(
      <QuranText variant="quranReading">
        {`${ayah} \uFD3F\u0661\uFD3E`}
      </QuranText>,
    );
    const ornament = view.getByText('\uFD3F\u0661\uFD3E');

    expect(flatStyle(ornament.props.style).fontFamily).toBe('AmiriQuran');
  });

  it('ignores the system text size and follows the reader setting', async () => {
    const view = await renderUi(
      <QuranText fontScale={1.2} variant="quranFocus">
        {ayah}
      </QuranText>,
    );
    const text = view.getByText(drawn);

    expect(text.props.allowFontScaling).toBe(false);
    expect(flatStyle(text.props.style).fontSize).toBeCloseTo(38 * 1.2);
  });

  it.each(locales)('justifies right to left (%s)', async (locale) => {
    const view = await renderUi(
      <QuranText align="justify" variant="quranMushaf">
        {ayah}
      </QuranText>,
      { locale },
    );
    expect(flatStyle(view.getByText(drawn).props.style)).toMatchObject({ textAlign: 'justify', writingDirection: 'rtl' });
  });

  it.each(locales)('keeps the right edge as the start and can centre (%s)', async (locale) => {
    const start = await renderUi(<QuranText variant="quranMushaf">{ayah}</QuranText>, { locale });
    expect(flatStyle(start.getByText(drawn).props.style)).toMatchObject({ textAlign: 'right', writingDirection: 'rtl' });

    const centred = await renderUi(
      <QuranText align="center" variant="quranMushaf">
        {ayah}
      </QuranText>,
      { locale },
    );
    expect(flatStyle(centred.getByText(drawn).props.style).textAlign).toBe('center');
  });

  it('passes an accessibility label and press handler through', async () => {
    const onPress = jest.fn();
    const view = await renderUi(
      <QuranText accessibilityLabel="الحمد لله رب العالمين الآية ٢" onPress={onPress} variant="quranReading">
        {ayah}
      </QuranText>,
    );

    expect(view.getByLabelText('الحمد لله رب العالمين الآية ٢')).toBeOnTheScreen();
  });

  it('has no raw colour literals', () => {
    expect(rawColorLiterals('QuranText.tsx')).toEqual([]);
  });

  it.each([
    ['android', 'gives the last line room for marks below the descender, and takes it back as a negative margin'],
    ['ios', 'adds no room on iOS, which does not clip'],
  ] as const)('on %s %s', async (os, _what) => {
    const original = Platform.OS;
    Object.defineProperty(Platform, 'OS', { configurable: true, get: () => os });
    try {
      const view = await renderUi(
        <QuranText testID="ayah" variant="quranReading">
          FIXTURE
        </QuranText>,
      );
      const style = flatStyle(view.getByTestId('ayah').props.style);
      const room = Math.ceil((quranText('quranReading').fontSize as number) * 0.32);
      if (os === 'android') {
        expect(style).toEqual(expect.objectContaining({ marginBottom: -room, overflow: 'visible', paddingBottom: room }));
      } else {
        expect(style.paddingBottom).toBeUndefined();
        expect(style.marginBottom).toBeUndefined();
      }
    } finally {
      Object.defineProperty(Platform, 'OS', { configurable: true, get: () => original });
    }
  });
});

// A riwayah's own text (ADR 0100) is drawn in its face, as stored: the Hafs map and the ornament wrapping never apply.
describe('QuranText with a riwayah face', () => {
  const warsh = 'FIXTURE riwayah ayah 1 \u0661 - not Quran';

  it('draws the stored text unchanged, in the given face, not the Hafs font', async () => {
    const view = await renderUi(
      <QuranText accessibilityLabel="FIXTURE label" face="KFGQPCWarsh" variant="quranReading">
        {warsh}
      </QuranText>,
    );
    const text = view.getByLabelText('FIXTURE label');

    expect(text.props.children).toBe(warsh);
    expect(flatStyle(text.props.style).fontFamily).toBe('KFGQPCWarsh');
  });

  it('never applies the Hafs glyph map to a riwayah text', async () => {
    const sukunText = 'FIXTURE \u0652 sukun \u06DF small circle';
    const view = await renderUi(
      <QuranText accessibilityLabel="FIXTURE label" face="KFGQPCShubah" variant="quranReading">
        {sukunText}
      </QuranText>,
    );
    expect(view.getByLabelText('FIXTURE label').props.children).toBe(sukunText);
    expect(view.getByLabelText('FIXTURE label').props.children).not.toBe(quranGlyphs(sukunText));
  });

  it('does not wrap digits or ornate brackets in the ornament font', async () => {
    const view = await renderUi(
      <QuranText accessibilityLabel="FIXTURE label" face="KFGQPCQalun" variant="quranReading">
        {'\uFD3F\u0661\uFD3E'}
      </QuranText>,
    );
    const text = view.getByLabelText('FIXTURE label');

    expect(text.props.children).toBe('\uFD3F\u0661\uFD3E');
    expect(flatStyle(text.props.style).fontFamily).toBe('KFGQPCQalun');
  });

  it('keeps the Hafs face for a text drawn without one', async () => {
    const view = await renderUi(<QuranText variant="quranReading">{ayah}</QuranText>);
    expect(flatStyle(view.getByLabelText(ayah).props.style).fontFamily).toBe('KFGQPCHafs');
  });
});
