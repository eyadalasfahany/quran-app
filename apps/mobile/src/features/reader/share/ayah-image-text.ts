import { formatNumber } from '@/core/i18n';

export type ShareVerse = { verseNumber: number; textUthmani: string };

/** The image's paragraph (ADR 0120 item 3): each ayah exactly as stored, then « ﴿N﴾» in Arabic digits, joined by one space. */
export function ayahImageText(verses: readonly ShareVerse[]): string {
  return verses.map((v) => `${v.textUthmani} ﴿${formatNumber(v.verseNumber, 'ar')}﴾`).join(' ');
}

export type AyahImagePart = { text: string; marker: string };

/** Each ayah exactly as stored and its « ﴿N﴾» marker, so the marker can take the accent colour. Text never altered. */
export function ayahImageParts(verses: readonly ShareVerse[]): AyahImagePart[] {
  return verses.map((v) => ({ text: v.textUthmani, marker: `﴿${formatNumber(v.verseNumber, 'ar')}﴾` }));
}
