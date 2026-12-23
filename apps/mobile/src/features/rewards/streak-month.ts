import type { DayState } from './data/streak';
import { addDays } from './data/streak';

export type MonthCell =
  | { kind: 'blank'; key: string }
  | { kind: 'day'; key: string; date: string; day: number; state: DayState; future: boolean };

const pad = (value: number): string => String(value).padStart(2, '0');

/**
 * The cells of one month, starting at `weekStart` (0 Sunday to 6 Saturday), padded with blanks to whole weeks.
 * `states` holds the days that have a state; any other day is 'none'. Days after `today` are future.
 */
export function monthCells(
  year: number,
  month: number,
  weekStart: number,
  states: ReadonlyMap<string, DayState>,
  today: string,
): MonthCell[] {
  const first = new Date(Date.UTC(year, month - 1, 1));
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const lead = (first.getUTCDay() - weekStart + 7) % 7;
  const cells: MonthCell[] = [];
  for (let index = 0; index < lead; index += 1) {
    cells.push({ kind: 'blank', key: `lead-${index}` });
  }
  for (let day = 1; day <= daysInMonth; day += 1) {
    const date = `${year}-${pad(month)}-${pad(day)}`;
    cells.push({
      kind: 'day',
      key: date,
      date,
      day,
      state: states.get(date) ?? 'none',
      future: date > today,
    });
  }
  while (cells.length % 7 !== 0) {
    cells.push({ kind: 'blank', key: `tail-${cells.length}` });
  }
  return cells;
}

/** The states of the last seven days, oldest first, ending today. A day with no state reads as 'none'. */
export function recentDayStates(states: ReadonlyMap<string, DayState>, today: string, count = 7): DayState[] {
  return Array.from({ length: count }, (_, index) => states.get(addDays(today, index - (count - 1))) ?? 'none');
}

/** The device's local calendar day as 'YYYY-MM-DD'. */
export function localDay(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** The days that count (read or made up), for the pause's check that a page came after the last pause. */
export function creditedDays(states: ReadonlyMap<string, DayState>): string[] {
  return [...states.entries()].filter(([, state]) => state === 'read' || state === 'makeup').map(([date]) => date);
}

/** «ديسمبر ٢٠٢٦» / "December 2026": the month name and the year, in the locale's digits. */
export function monthTitleOf(year: number, month: number, locale: 'ar' | 'en', formatNumberFn: (value: number) => string): string {
  const name = new Intl.DateTimeFormat(locale === 'ar' ? 'ar' : 'en', { month: 'long' }).format(new Date(Date.UTC(year, month - 1, 15, 12)));
  return locale === 'ar' ? `${name} ${formatNumberFn(year)}` : `${name} ${year}`;
}
