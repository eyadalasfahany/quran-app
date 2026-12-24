import type { TFunction } from 'i18next';

import { formatNumber } from '@/core/i18n';

export type TextDirection = 'rtl' | 'ltr';

/**
 * The copy and share text: the ayah exactly as stored, its «﴿N﴾» marker, then the reference line.
 * The ayah string is concatenated as is; nothing here trims or normalizes it.
 */
export function ayahShareText(textUthmani: string, verseNumber: number, reference: string): string {
  return `${textUthmani} ﴿${formatNumber(verseNumber, 'ar')}﴾\n${reference}`;
}

/**
 * The copy and share text of a riwayah ayah (ADR 0100): the riwayah's text exactly as stored, which already ends in its
 * own ayah mark, then the reference line. Nothing is added to the text.
 */
export function riwayahShareText(text: string, reference: string): string {
  return `${text}\n${reference}`;
}

// Hebrew, Arabic, Syriac, Thaana, NKo and the Arabic presentation forms.
/**
 * The name a tafsir shows in the interface language: its Arabic name in Arabic and its English
 * name in English, falling back to the other one, then to the caller's placeholder.
 */
export function tafsirDisplayName(
  names: { name: string | null; nameAr: string | null; languageCode?: string | null },
  locale: 'ar' | 'en',
  fallback: string,
): string {
  // QF can translate an English tafsir's name into Arabic, so an English tafsir always shows its English name.
  if (names.languageCode === 'en') {
    return names.name !== null && names.name.trim() !== '' ? names.name : fallback;
  }
  const primary = locale === 'ar' ? names.nameAr : names.name;
  const secondary = locale === 'ar' ? names.name : names.nameAr;
  if (primary !== null && primary.trim() !== '') {
    return primary;
  }
  if (secondary !== null && secondary.trim() !== '') {
    return secondary;
  }
  return fallback;
}

/** The library a tafsir comes from, for its credit: the API keys QUL's tafsirs «qul-…» (ADR 0144), the rest are QF's. */
export function tafsirLibrary(sourceKey: string | null | undefined): string {
  return sourceKey?.startsWith('qul-') === true ? 'QUL' : 'Quran Foundation';
}

/**
 * The author in the interface language, with the same fallback as the name: Arabic author in
 * Arabic and English author in English, then the other one. Null when neither is set.
 */
export function tafsirAuthorName(
  option: { authorName: string | null; authorAr: string | null; languageCode?: string | null },
  locale: 'ar' | 'en',
): string | null {
  if (option.languageCode === 'en') {
    return option.authorName !== null && option.authorName.trim() !== '' ? option.authorName : null;
  }
  const primary = locale === 'ar' ? option.authorAr : option.authorName;
  const secondary = locale === 'ar' ? option.authorName : option.authorAr;
  if (primary !== null && primary.trim() !== '') {
    return primary;
  }
  if (secondary !== null && secondary.trim() !== '') {
    return secondary;
  }
  return null;
}

export type TafsirRowStatus = 'downloading' | 'failed';

/**
 * The subtitle of a tafsir's download row: the status while a download runs or after one fails, then
 * the author and the pack size, joined with « · ». The size is left out when it is 0.
 */
export function tafsirRowSubtitle(
  row: { status?: TafsirRowStatus; author: string | null; packSizeBytes: number },
  t: TFunction,
  locale: 'ar' | 'en',
): string {
  const parts: string[] = [];
  if (row.status === 'downloading') {
    parts.push(t('ui.download.downloading'));
  }
  if (row.status === 'failed') {
    parts.push(t('ui.download.failed'));
  }
  if (row.author !== null) {
    // An author in the other script pulls the size after it into its own direction («MB 1 · المحلي» in English).
    // First-strong isolates (U+2068 … U+2069) keep the name to itself.
    const interfaceDirection: TextDirection = locale === 'ar' ? 'rtl' : 'ltr';
    const sameDirection = textDirection(row.author, interfaceDirection) === interfaceDirection;
    parts.push(sameDirection ? row.author : `⁨${row.author}⁩`);
  }
  if (row.packSizeBytes > 0) {
    parts.push(t('ui.download.size', { size: formatNumber(Number((row.packSizeBytes / 1e6).toFixed(1)), locale) }));
  }
  return parts.join(' · ');
}

const rtlStrong =/[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF]/u;
const ltrStrong = /[A-Za-z\u00C0-\u024F\u0370-\u03FF\u0400-\u04FF]/u;

/** Direction of the first strong character, so a field follows what the reader types. */
export function textDirection(text: string, fallback: TextDirection): TextDirection {
  for (const char of text) {
    if (rtlStrong.test(char)) {
      return 'rtl';
    }
    if (ltrStrong.test(char)) {
      return 'ltr';
    }
  }
  return fallback;
}
