// The day's ayah is the verse at this day's position in mushaf order, counted from this calendar day (ADR 0116).
export const AYAH_OF_THE_DAY_EPOCH = '2026-01-01';
export const VERSE_COUNT = 6236;

const DAY_MS = 86_400_000;

// The local calendar day as UTC midnight, so the day count ignores DST (a 23 or 25 hour day counts as one day).
function calendarDayMs(date: Date): number {
  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
}

function epochMs(): number {
  const [year, month, day] = AYAH_OF_THE_DAY_EPOCH.split('-').map(Number) as [number, number, number];
  return Date.UTC(year, month - 1, day);
}

/** Whole local calendar days from the epoch; negative before it. */
export function dayNumber(date: Date): number {
  return Math.round((calendarDayMs(date) - epochMs()) / DAY_MS);
}

/** The verse id (mushaf order, 1…6236) of the day that contains `date`. */
export function ayahOfTheDayId(date: Date): number {
  return (((dayNumber(date) % VERSE_COUNT) + VERSE_COUNT) % VERSE_COUNT) + 1;
}

/** The local calendar date as «YYYY-MM-DD», the key that changes at local midnight. */
export function localDateKey(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

/** The day's verse id for a «YYYY-MM-DD» key from `localDateKey`, read at noon so no DST change shifts it. */
export function ayahOfTheDayIdForKey(dayKey: string): number {
  const [year, month, day] = dayKey.split('-').map(Number) as [number, number, number];
  return ayahOfTheDayId(new Date(year, month - 1, day, 12));
}
