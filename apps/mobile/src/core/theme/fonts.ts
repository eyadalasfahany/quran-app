import type { FontWeight } from '@quran/design-tokens';

export const uiFontFamilies: Record<FontWeight, string> = {
  400: 'IBMPlexSansArabic-Regular',
  500: 'IBMPlexSansArabic-Medium',
  600: 'IBMPlexSansArabic-SemiBold',
  700: 'IBMPlexSansArabic-Bold',
};

export const uiFonts = {
  'IBMPlexSansArabic-Regular': require('../../../assets/fonts/IBMPlexSansArabic/IBMPlexSansArabic-Regular.ttf'),
  'IBMPlexSansArabic-Medium': require('../../../assets/fonts/IBMPlexSansArabic/IBMPlexSansArabic-Medium.ttf'),
  'IBMPlexSansArabic-SemiBold': require('../../../assets/fonts/IBMPlexSansArabic/IBMPlexSansArabic-SemiBold.ttf'),
  'IBMPlexSansArabic-Bold': require('../../../assets/fonts/IBMPlexSansArabic/IBMPlexSansArabic-Bold.ttf'),
};

export const displayFontFamilies = {
  400: 'Amiri-Regular',
  700: 'Amiri-Bold',
} as const;

export const readingFonts = {
  'Amiri-Regular': require('../../../assets/fonts/Amiri/Amiri-Regular.ttf'),
  'Amiri-Bold': require('../../../assets/fonts/Amiri/Amiri-Bold.ttf'),
  AmiriQuran: require('../../../assets/fonts/Amiri/AmiriQuran.ttf'),
  KFGQPCHafs: require('../../../assets/fonts/KFGQPC/uthmanic_hafs_v20.ttf'),
};

/**
 * The font every Quran verse is drawn in (ADR 0142, which replaces ADR 0090 decision 3): the King Fahd Complex's Hafs
 * font. The text is drawn through the glyph map (quranGlyphs), never as stored; the stored text does not change.
 */
export const quranFontFamily = 'KFGQPCHafs' as const;

/**
 * The font for the ornate brackets ﴿ ﴾ and the Arabic-Indic number inside them (AyahEndMark, and a verse's marker in a
 * share image). The Hafs font has no brackets, so these keep Amiri Quran's ornate parentheses.
 */
export const ornamentFontFamily = 'AmiriQuran' as const;

export const bundledFonts = { ...uiFonts, ...readingFonts };
