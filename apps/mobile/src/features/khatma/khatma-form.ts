import type { KhatmaLog, KhatmaPlan, KhatmaType } from './data/model';
import type { KhatmaPlanPatch } from './data/repository';
import { addDays, diffDays, durationFromToday } from './data/plan';

export type PaceMode = 'days' | 'endDate' | 'pages';

export const KHATMA_NAME_MAX = 60;
/** The most days the days stepper goes to (ADR 0130 item 4). */
export const MAX_PACE_DAYS = 730;

/** Days since the start date, 0 before it. The pace counts from today, so these are already spent (ADR 0129). */
export function elapsedDays(startDate: string, today: string): number {
  return Math.max(0, diffDays(startDate, today));
}

/** The days the reader sees: what is left from today, at least 1. An overdue khatma shows 1, its stored value is kept. */
export function shownDays(stored: number, startDate: string, today: string): number {
  return Math.max(1, stored - elapsedDays(startDate, today));
}

/** The stored duration for "finish in `days` from today". An upcoming khatma has no elapsed days, so it is `days`. */
export function storedFromDays(days: number, startDate: string, today: string): number {
  return durationFromToday(startDate, today, Math.max(1, days));
}

/** The last day of the khatma as stored. */
export function endDateOf(stored: number, startDate: string): string {
  return addDays(startDate, stored - 1);
}

/** The first day that counts: today, or the start date when it is later. */
export function firstCountedDay(startDate: string, today: string): string {
  return today > startDate ? today : startDate;
}

/** The stored duration for a khatma that ends on `endDate`, counting from the first counted day. */
export function storedFromEndDate(endDate: string, startDate: string, today: string): number {
  const days = diffDays(firstCountedDay(startDate, today), endDate) + 1;
  return storedFromDays(days, startDate, today);
}

/** Pages still to read when today starts: the pages the logs before today do not cover. */
export function pagesLeftAtStartOfDay(
  pagesTotal: number,
  logs: readonly Pick<KhatmaLog, 'date' | 'pagesRead'>[],
  today: string,
): number {
  const before = logs.reduce((sum, log) => (log.date === today ? sum : sum + log.pagesRead), 0);
  return Math.max(0, pagesTotal - before);
}

/** Pages a day that finish the pages left in the days the reader sees. */
export function pagesPerDayOf(stored: number, startDate: string, today: string, pagesLeft: number): number {
  return Math.ceil(pagesLeft / shownDays(stored, startDate, today));
}

/** The stored duration for reading `pagesPerDay` pages a day until the pages left are done. */
export function storedFromPagesPerDay(
  pagesPerDay: number,
  startDate: string,
  today: string,
  pagesLeft: number,
): number {
  return storedFromDays(Math.ceil(pagesLeft / Math.max(1, pagesPerDay)), startDate, today);
}

/** Converts a `yyyy-mm-dd` key to a local Date at midnight (the pickers' value). */
export function keyToDate(key: string): Date {
  const [year, month, day] = key.split('-').map(Number) as [number, number, number];
  return new Date(year, month - 1, day);
}

/** The form's values for one khatma. */
export type KhatmaFormValues = {
  name: string | null;
  type: KhatmaType;
  durationDays: number;
  startVerseId: number;
  endVerseId: number;
  startDate: string;
};

/** Only the fields that differ from the plan, so saving an untouched khatma changes nothing (ADR 0130 item 6). */
export function changedFields(plan: KhatmaPlan, next: KhatmaFormValues): KhatmaPlanPatch {
  const patch: KhatmaPlanPatch = {};
  if ((plan.name ?? null) !== next.name) patch.name = next.name;
  if (plan.type !== next.type) patch.type = next.type;
  if (plan.durationDays !== next.durationDays) patch.durationDays = next.durationDays;
  if (plan.startVerseId !== next.startVerseId) patch.startVerseId = next.startVerseId;
  if (plan.endVerseId !== next.endVerseId) patch.endVerseId = next.endVerseId;
  if (plan.startDate !== next.startDate) patch.startDate = next.startDate;
  return patch;
}
