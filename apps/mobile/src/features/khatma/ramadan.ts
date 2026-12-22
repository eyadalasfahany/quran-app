import { shiftLocalDay, toHijri } from '@/features/hijri/data/hijri-date';

import { toLocalDateString } from './data/plan';

const RAMADAN_MONTH = 9;
/** Enough days to reach the next Ramadan, which is at most about 355 days away. */
const SEARCH_DAYS = 400;

/**
 * Ramadan for the khatma form (ADR 0130 item 5): inside Ramadan, from today to its last day; otherwise the next 1
 * Ramadan. The month's length comes from the Umm al-Qura calendar, so 29 or 30 days. Null when the device has no
 * Hijri calendar, and the button is hidden.
 */
export function nextRamadan(today: Date, adjustDays: number): { startDate: string; days: number } | null {
  for (let offset = 0; offset <= SEARCH_DAYS; offset++) {
    const day = shiftLocalDay(today, offset);
    const hijri = toHijri(day, adjustDays);
    if (hijri === null) {
      return null;
    }
    if (hijri.month === RAMADAN_MONTH && (offset === 0 || hijri.day === 1)) {
      return { startDate: toLocalDateString(day), days: daysLeftInMonth(day, adjustDays) };
    }
  }
  return null;
}

/** Days from `date` to the end of its Hijri month, `date` included. */
function daysLeftInMonth(date: Date, adjustDays: number): number {
  const month = toHijri(date, adjustDays);
  let left = 1;
  while (left < 31) {
    const next = toHijri(shiftLocalDay(date, left), adjustDays);
    if (next === null || month === null || next.month !== month.month || next.year !== month.year) {
      break;
    }
    left++;
  }
  return left;
}
