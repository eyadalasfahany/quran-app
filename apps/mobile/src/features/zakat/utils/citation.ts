import type { TFunction } from 'i18next';

import { formatNumber, type Locale } from '@/core/i18n';

import type { Citation } from '../data/types';

/** A rule's source as shown under it: «(الزحيلي، ج٣، ص١٨٣٠)» or «(فتوى رقم ٨٨٤٨)». */
export function citationText(citation: Citation | undefined, t: TFunction, locale: Locale): string | null {
  if (citation === undefined) {
    return null;
  }
  if (citation.book === 'daralifta') {
    return t('zakat.cite.fatwa', { number: formatNumber(citation.fatwa, locale) });
  }
  return t('zakat.cite.book', {
    page: formatNumber(citation.page, locale),
    volume: formatNumber(citation.volume, locale),
  });
}
