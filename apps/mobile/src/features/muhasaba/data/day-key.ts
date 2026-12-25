import { localDateKey } from '@/features/rewards/data/activity-repository';

/** Local noon of a 'YYYY-MM-DD' key, so a DST change never moves the day. */
export function dateOfKey(key: string): Date {
  const [year, month, day] = key.split('-').map(Number) as [number, number, number];
  return new Date(year, month - 1, day, 12);
}

/** The key `days` after `key`. */
export function shiftDayKey(key: string, days: number): string {
  const date = dateOfKey(key);
  date.setDate(date.getDate() + days);
  return localDateKey(date.getTime());
}

/** True for a real calendar day written as 'YYYY-MM-DD' (a link's parameter is not trusted). */
export function isDayKey(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && localDateKey(dateOfKey(value).getTime()) === value;
}

const FALLBACK_HOUR = 4;
// A city chosen in another time zone can put its Fajr anywhere in the phone's day; only a night hour is used.
const LATEST_FAJR_HOUR = 8;

/** When the day of `date` begins: its Fajr, or 4:00 without a usable Fajr. */
export function dayStart(date: Date, fajr: Date | null): Date {
  if (fajr !== null && Number.isFinite(fajr.getTime()) && localDateKey(fajr.getTime()) === localDateKey(date.getTime()) && fajr.getHours() < LATEST_FAJR_HOUR) {
    return fajr;
  }
  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), FALLBACK_HOUR);
}

/** The muhasaba day of an instant. The night (qiyam, witr) belongs to the day before it, so a day ends at Fajr. */
export function muhasabaDayKey(at: Date, fajr: Date | null): string {
  const today = localDateKey(at.getTime());
  return at.getTime() < dayStart(at, fajr).getTime() ? shiftDayKey(today, -1) : today;
}

/** The Saturday that begins the week of `key`: his week runs from Saturday to Friday, in every language. */
export function weekStartKey(key: string): string {
  return shiftDayKey(key, -((dateOfKey(key).getDay() + 1) % 7));
}

/** The seven keys of a week, Saturday to Friday. */
export function weekKeys(startKey: string): string[] {
  return Array.from({ length: 7 }, (_, index) => shiftDayKey(startKey, index));
}
