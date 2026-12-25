import type { TFunction } from 'i18next';

import { formatNumber } from '@/core/i18n';
import type { Locale } from '@/core/i18n/locale';

import { dateOfKey } from './data/day-key';
import type { MuhasabaItem } from './data/items';
import type { MuhasabaTable } from './data/settings';

/** A deed's name in his men's or women's table. With a `date`, the fast is named after its day. */
export function itemLabel(t: TFunction, item: MuhasabaItem, table: MuhasabaTable | null, date?: string): string {
  if (item.days === 'monThu' && date !== undefined) {
    return t(`muhasaba.fasting.${dateOfKey(date).getDay()}` as never);
  }
  return t(`muhasaba.${table === 'women' && item.womenLabel === true ? 'itemsWomen' : 'items'}.${item.key}` as never);
}

/** What a deed asks for, in a sentence or two. The wording is the app's own, approved by the developer. */
export function itemAbout(t: TFunction, item: MuhasabaItem, table: MuhasabaTable | null): string {
  return t(`muhasaba.about.${table === 'women' && item.womenLabel === true ? 'itemsWomen' : 'items'}.${item.key}` as never);
}

/** «١٨ من ٣٤». */
export function countText(t: TFunction, done: number, total: number, locale: Locale): string {
  return t('muhasaba.count', { done: formatNumber(done, locale), total: formatNumber(total, locale) });
}
