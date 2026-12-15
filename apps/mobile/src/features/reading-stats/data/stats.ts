import type { DayPages, Period, PeriodBucket, PeriodSummary, WeekDay } from './types';

const DAY_MS = 86_400_000;

// All dates are local YYYY-MM-DD strings. Calendar arithmetic uses UTC so that DST can never shift a day (ADR 0118).

function parseDate(date: string): number {
  return Date.UTC(Number(date.slice(0, 4)), Number(date.slice(5, 7)) - 1, Number(date.slice(8, 10)));
}

function formatUtc(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

export function addDays(date: string, n: number): string {
  return formatUtc(parseDate(date) + n * DAY_MS);
}

/** 0 = Sunday … 6 = Saturday. */
export function weekdayOf(date: string): number {
  return new Date(parseDate(date)).getUTCDay();
}

function pagesMap(days: readonly DayPages[]): Map<string, number> {
  const map = new Map<string, number>();
  for (const day of days) {
    map.set(day.date, (map.get(day.date) ?? 0) + day.pages);
  }
  return map;
}

function metGoal(pages: number, target: number): boolean {
  return pages >= target;
}

/** A fixed goal, or the goal in force on each date (ADR 0118; a changed goal keeps past days as they were). */
export type PagesTarget = number | ((date: string) => number);

function targetFn(target: PagesTarget): (date: string) => number {
  return typeof target === 'number' ? () => target : target;
}

/** Days in a calendar month (month is 1-based). */
function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/** The month `k` months away from (year, month); month is 1-based. */
function shiftMonth(year: number, month: number, k: number): { year: number; month: number } {
  const index = new Date(Date.UTC(year, month - 1 + k, 1));
  return { year: index.getUTCFullYear(), month: index.getUTCMonth() + 1 };
}

function monthKey(year: number, month: number): string {
  return `${year}-${pad2(month)}`;
}

/** Consecutive goal days ending today, or ending yesterday while today's goal is not met yet (ADR 0118). */
export function currentStreak(days: readonly DayPages[], today: string, target: PagesTarget): number {
  const map = pagesMap(days);
  const targetOn = targetFn(target);
  const isGoal = (date: string) => metGoal(map.get(date) ?? 0, targetOn(date));
  let cursor: string;
  if (isGoal(today)) {
    cursor = today;
  } else if (isGoal(addDays(today, -1))) {
    cursor = addDays(today, -1);
  } else {
    return 0;
  }
  let count = 0;
  while (isGoal(cursor)) {
    count += 1;
    cursor = addDays(cursor, -1);
  }
  return count;
}

/** The longest run of consecutive calendar goal days in the whole history. */
export function longestStreak(days: readonly DayPages[], target: PagesTarget): number {
  const targetOn = targetFn(target);
  const goalDates = [...pagesMap(days).entries()]
    .filter(([date, pages]) => metGoal(pages, targetOn(date)))
    .map(([date]) => date)
    .sort();
  let longest = 0;
  let run = 0;
  let previous: string | null = null;
  for (const date of goalDates) {
    run = previous !== null && addDays(previous, 1) === date ? run + 1 : 1;
    longest = Math.max(longest, run);
    previous = date;
  }
  return longest;
}

/** The 7 days of the week containing today, starting on `weekStart` (0 = Sunday … 6 = Saturday). */
export function weekDays(days: readonly DayPages[], today: string, target: PagesTarget, weekStart: number): WeekDay[] {
  const map = pagesMap(days);
  const targetOn = targetFn(target);
  const offset = (weekdayOf(today) - weekStart + 7) % 7;
  const start = addDays(today, -offset);
  const result: WeekDay[] = [];
  for (let i = 0; i < 7; i += 1) {
    const date = addDays(start, i);
    const pages = map.get(date) ?? 0;
    const dayTarget = targetOn(date);
    let state: WeekDay['state'];
    if (date > today) {
      state = 'future';
    } else if (metGoal(pages, dayTarget)) {
      state = 'met';
    } else if (date === today) {
      state = 'today';
    } else {
      state = 'missed';
    }
    result.push({
      date,
      weekday: (weekStart + i) % 7,
      pages,
      state,
      isToday: date === today,
      fraction: Math.min(1, pages / dayTarget),
    });
  }
  return result;
}

/** Goal days among the `n` days ending today. */
export function goalDaysInLast(days: readonly DayPages[], today: string, target: PagesTarget, n = 30): number {
  const map = pagesMap(days);
  const targetOn = targetFn(target);
  let count = 0;
  for (let i = 0; i < n; i += 1) {
    const date = addDays(today, -i);
    if (metGoal(map.get(date) ?? 0, targetOn(date))) {
      count += 1;
    }
  }
  return count;
}

type Range = { start: string; end: string };

function sumRange(map: Map<string, number>, today: string, range: Range): { pages: number; daysRead: number } {
  let pages = 0;
  let daysRead = 0;
  for (const [date, value] of map) {
    if (date >= range.start && date <= range.end && date <= today && value > 0) {
      pages += value;
      daysRead += 1;
    }
  }
  return { pages, daysRead };
}

function dayBuckets(map: Map<string, number>, today: string, range: Range): PeriodBucket[] {
  const buckets: PeriodBucket[] = [];
  for (let date = range.start; date <= range.end; date = addDays(date, 1)) {
    buckets.push({
      key: date,
      kind: 'day',
      pages: date > today ? 0 : (map.get(date) ?? 0),
      isCurrent: date === today,
    });
  }
  return buckets;
}

function monthBuckets(
  map: Map<string, number>,
  today: string,
  firstYear: number,
  firstMonth: number,
  lastYear: number,
  lastMonth: number,
): PeriodBucket[] {
  const buckets: PeriodBucket[] = [];
  let cursor = { year: firstYear, month: firstMonth };
  const todayKey = today.slice(0, 7);
  while (cursor.year < lastYear || (cursor.year === lastYear && cursor.month <= lastMonth)) {
    const key = monthKey(cursor.year, cursor.month);
    const range = monthRange(cursor.year, cursor.month);
    buckets.push({
      key,
      kind: 'month',
      pages: sumRange(map, today, range).pages,
      isCurrent: key === todayKey,
    });
    cursor = shiftMonth(cursor.year, cursor.month, 1);
  }
  return buckets;
}

function monthRange(year: number, month: number): Range {
  return {
    start: `${year}-${pad2(month)}-01`,
    end: `${year}-${pad2(month)}-${pad2(daysInMonth(year, month))}`,
  };
}

function yearRange(year: number): Range {
  return { start: `${year}-01-01`, end: `${year}-12-31` };
}

function changePercent(pages: number, previousPages: number | null): number | null {
  if (previousPages === null || previousPages === 0) {
    return null;
  }
  return Math.round(((pages - previousPages) / previousPages) * 100);
}

function summary(
  period: Period,
  map: Map<string, number>,
  today: string,
  range: Range,
  buckets: PeriodBucket[],
  previousRange: Range | null,
): PeriodSummary {
  const { pages, daysRead } = sumRange(map, today, range);
  const previousPages = previousRange === null ? null : sumRange(map, today, previousRange).pages;
  return {
    period,
    start: range.start,
    end: range.end,
    pages,
    daysRead,
    averagePerReadDay: daysRead ? Math.round(pages / daysRead) : 0,
    buckets,
    previousPages,
    changePercent: changePercent(pages, previousPages),
  };
}

/** Totals and buckets for one period, with the previous period for comparison (ADR 0118). */
export function periodSummary(
  days: readonly DayPages[],
  today: string,
  period: Period,
  weekStart: number,
): PeriodSummary {
  const map = pagesMap(days);
  const todayDate = parseDate(today);
  const todayYear = new Date(todayDate).getUTCFullYear();
  const todayMonth = new Date(todayDate).getUTCMonth() + 1;

  if (period === 'week') {
    const offset = (weekdayOf(today) - weekStart + 7) % 7;
    const start = addDays(today, -offset);
    const range = { start, end: addDays(start, 6) };
    const previousRange = { start: addDays(start, -7), end: addDays(start, -1) };
    return summary(period, map, today, range, dayBuckets(map, today, range), previousRange);
  }

  if (period === 'month') {
    const range = monthRange(todayYear, todayMonth);
    const previous = shiftMonth(todayYear, todayMonth, -1);
    return summary(
      period,
      map,
      today,
      range,
      dayBuckets(map, today, range),
      monthRange(previous.year, previous.month),
    );
  }

  if (period === 'year') {
    const range = yearRange(todayYear);
    return summary(
      period,
      map,
      today,
      range,
      monthBuckets(map, today, todayYear, 1, todayYear, 12),
      yearRange(todayYear - 1),
    );
  }

  // all: from the first month with data (or today's month if none) to today's month.
  const firstDate = [...map.entries()]
    .filter(([date, pages]) => pages > 0 && date <= today)
    .reduce((earliest, [date]) => (date < earliest ? date : earliest), today);
  const firstYear = Number(firstDate.slice(0, 4));
  const firstMonth = Number(firstDate.slice(5, 7));
  const range = { start: `${firstYear}-${pad2(firstMonth)}-01`, end: today };
  return summary(
    period,
    map,
    today,
    range,
    monthBuckets(map, today, firstYear, firstMonth, todayYear, todayMonth),
    null,
  );
}
