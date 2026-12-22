import type { KhatmaLog, KhatmaPlan } from './model';

/** Local calendar date as `yyyy-mm-dd` (not UTC). */
export function toLocalDateString(d: Date): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function parseLocalDate(dateStr: string): { year: number; month: number; day: number } {
  const parts = dateStr.split('-');
  if (parts.length !== 3) {
    throw new Error(`Invalid local date format "${dateStr}". Expected YYYY-MM-DD.`);
  }
  const [yearStr, monthStr, dayStr] = parts;
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);
  if (isNaN(year) || isNaN(month) || isNaN(day)) {
    throw new Error(`Invalid local date "${dateStr}".`);
  }
  return { year, month, day };
}

export function addDays(dateStr: string, days: number): string {
  const { year, month, day } = parseLocalDate(dateStr);
  const date = new Date(year, month - 1, day);
  date.setDate(date.getDate() + days);
  return toLocalDateString(date);
}

/** Whole calendar days from `fromDateStr` to `toDateStr` (local dates). */
export function diffDays(fromDateStr: string, toDateStr: string): number {
  const from = parseLocalDate(fromDateStr);
  const to = parseLocalDate(toDateStr);
  const fromDate = new Date(from.year, from.month - 1, from.day);
  const toDate = new Date(to.year, to.month - 1, to.day);
  const msPerDay = 24 * 60 * 60 * 1000;
  return Math.round((toDate.getTime() - fromDate.getTime()) / msPerDay);
}

/**
 * Stored `duration_days` for "finish in `days` from today": the plan keeps its start date, so the end date is
 * start + duration - 1, and the elapsed days are added to `days`.
 */
export function durationFromToday(startDate: string, today: string, days: number): number {
  return Math.max(0, diffDays(startDate, today)) + days;
}

/** Pages from `startPage` to `endPage`, both included. */
export function pagesInRange(startPage: number, endPage: number): number {
  return endPage - startPage + 1;
}

/** Stored duration for a plan that runs from `startDate` through `endDate`, both included. */
export function durationForEndDate(startDate: string, endDate: string): number {
  return diffDays(startDate, endDate) + 1;
}

/** Stored duration for a plan that reads `pagesPerDay` pages each day (the last day may be short). */
export function durationForPagesPerDay(pagesTotal: number, pagesPerDay: number): number {
  return Math.ceil(pagesTotal / pagesPerDay);
}

/** Pages due per remaining plan day; if the plan ends today, all remaining pages are due. */
export function dailyTarget(pagesLeft: number, daysLeft: number): number {
  if (daysLeft <= 0) {
    return pagesLeft;
  }
  return Math.ceil(pagesLeft / daysLeft);
}

/** 1-based plan day number, clamped to `[1, durationDays]`. */
export function planDayIndex(startDate: string, today: string, durationDays: number): number {
  const offset = diffDays(startDate, today);
  const index = offset + 1;
  return Math.min(Math.max(index, 1), durationDays);
}

export type PlanProgress = {
  dayIndex: number;
  pagesRead: number;
  pagesTotal: number;
  pagesLeft: number;
  /** Pages logged today. */
  pagesToday: number;
  daysLeft: number;
  todayTarget: number;
  loggedDates: Set<string>;
  completed: boolean;
};

/**
 * Derives planner progress for `today`.
 *
 * `pagesTotal` is the page count of the plan's range, from its start verse to its end verse (resolved by the caller).
 * Before the start date the target is 0: a future khatma asks for nothing yet (ADR 0130 item 5).
 * Missed days are not penalized: `todayTarget` always redistributes remaining pages over remaining days.
 * The target is set by what was left at the start of the day, so reading today does not move it.
 */
export function planProgress(
  plan: Pick<KhatmaPlan, 'startDate' | 'durationDays'>,
  logs: readonly Pick<KhatmaLog, 'date' | 'pagesRead'>[],
  today: string,
  pagesTotal: number,
): PlanProgress {
  const dayIndex = planDayIndex(plan.startDate, today, plan.durationDays);
  const endDate = addDays(plan.startDate, plan.durationDays - 1);
  const effectiveToday = today < plan.startDate ? plan.startDate : today;
  const daysLeft = Math.max(0, diffDays(effectiveToday, endDate) + 1);

  const pagesRead = logs.reduce((sum, log) => sum + log.pagesRead, 0);
  const pagesLeft = Math.max(0, pagesTotal - pagesRead);
  const pagesToday = logs.reduce((sum, log) => (log.date === today ? sum + log.pagesRead : sum), 0);
  const todayTarget =
    today < plan.startDate ? 0 : dailyTarget(Math.max(0, pagesTotal - (pagesRead - pagesToday)), daysLeft);
  const loggedDates = new Set(logs.map((log) => log.date));
  const completed = pagesRead >= pagesTotal;

  return {
    dayIndex,
    pagesRead,
    pagesTotal,
    pagesLeft,
    pagesToday,
    daysLeft,
    todayTarget,
    loggedDates,
    completed,
  };
}
