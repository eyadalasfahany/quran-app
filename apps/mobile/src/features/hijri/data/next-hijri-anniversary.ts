import { shiftLocalDay, toHijri } from './hijri-date';

/**
 * The local date one Hijri year after `from`. Scans days `from + 350` … `from + 360` for the first day whose Hijri
 * month and day equal `from`'s. If day 30 does not exist in that next-year month, uses the last day of that month.
 */
export function nextHijriAnniversary(from: Date, adjustDays: number): Date {
  const start = toHijri(from, adjustDays);
  if (start === null) {
    throw new Error('Hijri calendar unavailable');
  }

  let lastOfMonth: Date | null = null;
  for (let offset = 350; offset <= 360; offset += 1) {
    const day = shiftLocalDay(from, offset);
    const hijri = toHijri(day, adjustDays);
    if (hijri === null) {
      continue;
    }
    if (hijri.month === start.month && hijri.day === start.day) {
      return day;
    }
    if (hijri.year === start.year + 1 && hijri.month === start.month) {
      lastOfMonth = day;
    }
  }

  if (start.day === 30 && lastOfMonth !== null) {
    return lastOfMonth;
  }
  if (lastOfMonth !== null) {
    return lastOfMonth;
  }
  return shiftLocalDay(from, 354);
}
