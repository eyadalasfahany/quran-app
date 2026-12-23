/** Weeks start on Saturday (ADR 0137). Day arithmetic is done in UTC on the 'YYYY-MM-DD' key, so no zone or DST moves it. */
const SATURDAY = 6;

/** The Saturday that starts the week of `date` ('YYYY-MM-DD'). */
export function weekStartOf(date: string): string {
  const weekday = new Date(`${date}T00:00:00Z`).getUTCDay();
  const back = (weekday - SATURDAY + 7) % 7;
  return new Date(Date.parse(`${date}T00:00:00Z`) - back * 86_400_000).toISOString().slice(0, 10);
}

/** True when the previous reported day is in an earlier week (or there is none). */
export function isFirstOfWeek(date: string, previous: string | null): boolean {
  return previous === null || weekStartOf(previous) < weekStartOf(date);
}

/** True when the previous reported day is in an earlier month (or there is none). */
export function isFirstOfMonth(date: string, previous: string | null): boolean {
  return previous === null || previous.slice(0, 7) < date.slice(0, 7);
}
