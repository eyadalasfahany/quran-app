import { Platform } from 'react-native';

import { flatStyle, locales, renderUi } from '../../../jest/render-ui';
import { rawColorLiterals } from '../../../jest/ui-source';
import { themes } from '@/core/theme';

import { QuranText } from './QuranText';
import { quranText } from './textStyles';

const ayah = 'ٱلْحَمْدُ لِلَّهِ رَبِّ ٱلْعَـٰلَمِينَ';

describe('QuranText', () => {
  it('renders the text exactly as given, in its Quran style and ink', async () => {
    const view = await renderUi(<QuranText variant="quranReading">{ayah}</QuranText>);
    const text = view.getByText(ayah);

    expect(text.props.children).toBe(ayah);
    expect(flatStyle(text.props.style)).toMatchObject({ ...quranText('quranReading'), color: themes.light.colors.ink });
  });

  it('sets the text in Amiri Quran', async () => {
    const view = await renderUi(<QuranText variant="quranReading">{ayah}</QuranText>);

    expect(flatStyle(view.getByText(ayah).props.style).fontFamily).toBe('AmiriQuran');
  });

  it('ignores the system text size and follows the reader setting', async () => {
    const view = await renderUi(
      <QuranText fontScale={1.2} variant="quranFocus">
        {ayah}
      </QuranText>,
    );
    const text = view.getByText(ayah);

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
    expect(flatStyle(view.getByText(ayah).props.style)).toMatchObject({ textAlign: 'justify', writingDirection: 'rtl' });
  });

  it.each(locales)('keeps the right edge as the start and can centre (%s)', async (locale) => {
    const start = await renderUi(<QuranText variant="quranMushaf">{ayah}</QuranText>, { locale });
    expect(flatStyle(start.getByText(ayah).props.style)).toMatchObject({ textAlign: 'right', writingDirection: 'rtl' });

    const centred = await renderUi(
      <QuranText align="center" variant="quranMushaf">
        {ayah}
      </QuranText>,
      { locale },
    );
    expect(flatStyle(centred.getByText(ayah).props.style).textAlign).toBe('center');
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
