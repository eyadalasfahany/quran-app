import type { TFunction } from 'i18next';

import { formatNumber } from '@/core/i18n';

import type { AyahRange } from './ayah-range';

/** «آل عمران · الآية ١٣», «آل عمران · الآيات ١٣–١٤», "Aal-i-Imraan · Ayah 13" (ADR 0120 item 7). */
export function shareCaption(t: TFunction, surahName: string, range: AyahRange, locale: 'ar' | 'en'): string {
  if (range.start === range.end) {
    return t('reader.share.captionOne', { surah: surahName, n: formatNumber(range.start, locale) });
  }
  return t('reader.share.captionRange', {
    surah: surahName,
    from: formatNumber(range.start, locale),
    to: formatNumber(range.end, locale),
  });
}
