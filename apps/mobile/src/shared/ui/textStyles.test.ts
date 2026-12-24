import { bundledFonts, quranFontFamily } from '@/core/theme';

import { displayText, maxFontScale, quranText, uiTextProps } from './textStyles';

describe('text styles', () => {
  it('maps display weights to loaded Amiri faces without fontWeight', () => {
    for (const token of ['displayLg', 'displayMd', 'displaySm', 'numeral'] as const) {
      const style = displayText(token);
      expect(Object.keys(bundledFonts)).toContain(style.fontFamily);
      expect(style.fontWeight).toBeUndefined();
    }
    expect(displayText('displaySm').fontFamily).toBe('Amiri-Bold');
    expect(displayText('numeral').fontFamily).toBe('Amiri-Regular');
  });

  it('sets the reader text and preview in Amiri Regular at their token sizes', () => {
    for (const token of ['readerText', 'readerPreview'] as const) {
      expect(displayText(token).fontFamily).toBe('Amiri-Regular');
      expect(displayText(token).fontWeight).toBeUndefined();
    }
    expect(displayText('readerText')).toMatchObject({ fontSize: 27, lineHeight: 56 });
    expect(displayText('readerPreview')).toMatchObject({ fontSize: 21, lineHeight: 42 });
  });

  it('sets Quran text in the King Fahd Complex Hafs font, the one bundled Quran font (ADR 0142)', () => {
    expect(quranText('quranReading').fontFamily).toBe('KFGQPCHafs');
    expect(quranFontFamily).toBe('KFGQPCHafs');
    expect(Object.keys(bundledFonts)).toContain(quranFontFamily);
  });

  it('scales Quran text and its line height with the reader setting', () => {
    expect(quranText('quranReading')).toEqual({
      direction: 'ltr',
      fontFamily: 'KFGQPCHafs',
      fontSize: 27,
      lineHeight: 57,
      textAlign: 'right',
      writingDirection: 'rtl',
    });
    const small = quranText('quranReading', 0.8);
    expect(small.fontSize).toBeCloseTo(21.6);
    expect(small.lineHeight).toBe(45);
    expect(Object.keys(bundledFonts)).toContain(quranText('quranWord').fontFamily);
    expect(quranText('quranMushaf')).toMatchObject({ fontSize: 25, lineHeight: 59 });
    expect(quranText('quranFocus')).toMatchObject({ fontSize: 38, lineHeight: 80 });
    expect(quranText('quranFocusAside')).toMatchObject({ fontSize: 24, lineHeight: 48 });
  });

  it('ties interface text to its Dynamic Type style with a growth cap', () => {
    expect(uiTextProps('body')).toEqual({ dynamicTypeRamp: 'body', maxFontSizeMultiplier: maxFontScale.content });
    expect(uiTextProps('caption', 'bar')).toEqual({
      dynamicTypeRamp: 'footnote',
      maxFontSizeMultiplier: maxFontScale.bar,
    });
  });
});
