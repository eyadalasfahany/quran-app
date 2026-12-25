import { formatWeekdayDate } from '@/core/i18n/dates';
import type { Locale } from '@/core/i18n/locale';
import { arabizeDigits } from '@/core/i18n/numbers';
import { clampAdjustDays, isHijriCalendarAvailable, shiftLocalDay, toHijri } from '@/features/hijri/data/hijri-date';
import { formatDayNumber } from '@/features/hijri/data/labels';

import { dateOfKey } from './data/day-key';

const HIJRI_TAG: Record<Locale, string> = { ar: 'ar-SA-u-ca-islamic-umalqura', en: 'en-u-ca-islamic-umalqura' };

/** «الجمعة» / "Friday". */
export function weekdayName(date: string, locale: Locale): string {
  return new Intl.DateTimeFormat(locale, { weekday: 'long' }).format(dateOfKey(date));
}

function hijriMonth(date: Date, locale: Locale): string {
  return new Intl.DateTimeFormat(HIJRI_TAG[locale], { month: 'long' }).format(date);
}

/** «الجمعة ١٦ رجب» / "Friday 16 Rajab". Without a Hijri calendar on the device, the Gregorian day. */
export function dayLine(date: string, locale: Locale, adjustDays: number): string {
  const hijri = isHijriCalendarAvailable() ? toHijri(dateOfKey(date), adjustDays) : null;
  if (hijri === null) {
    return formatWeekdayDate(dateOfKey(date), locale);
  }
  const shifted = shiftLocalDay(dateOfKey(date), clampAdjustDays(adjustDays));
  return `${weekdayName(date, locale)} ${formatDayNumber(hijri.day, locale)} ${hijriMonth(shifted, locale)}`;
}

/** «١٠ – ١٦ رجب», or «٢٨ جمادى الآخرة – ٥ رجب» across two months. Gregorian without a Hijri calendar. */
export function weekLine(from: string, to: string, locale: Locale, adjustDays: number): string {
  const start = isHijriCalendarAvailable() ? toHijri(dateOfKey(from), adjustDays) : null;
  const end = start === null ? null : toHijri(dateOfKey(to), adjustDays);
  if (start === null || end === null) {
    const format = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long' });
    const text = `${format.format(dateOfKey(from))} – ${format.format(dateOfKey(to))}`;
    return locale === 'ar' ? arabizeDigits(text) : text;
  }
  const month = (key: string) => hijriMonth(shiftLocalDay(dateOfKey(key), clampAdjustDays(adjustDays)), locale);
  const first = formatDayNumber(start.day, locale);
  const last = `${formatDayNumber(end.day, locale)} ${month(to)}`;
  return start.month === end.month ? `${first} – ${last}` : `${first} ${month(from)} – ${last}`;
}
