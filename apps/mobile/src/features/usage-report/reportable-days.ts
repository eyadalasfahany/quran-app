import { activityRange, listEarnedBadges, localDateKey, type RewardsStore } from '@/features/rewards/data/activity-repository';
import { addDays } from '@/features/rewards/data/streak';

/** A finished day is reported for this many days back (ADR 0137: the phone keeps a report at most 14 days). */
export const REPORT_WINDOW_DAYS = 14;

/**
 * The finished days still to report, oldest first: strictly before `today`, within the window, after `lastReported`.
 * A day with no activity row above zero and no badge earned that day is left out. Nothing is read when the clock moved
 * back (`lastReported` on or after `today`).
 */
export function reportableDays(store: RewardsStore, today: string, lastReported: string | null): string[] {
  if (lastReported !== null && lastReported >= today) {
    return [];
  }
  const windowStart = addDays(today, -REPORT_WINDOW_DAYS);
  const from = lastReported !== null && lastReported >= windowStart ? addDays(lastReported, 1) : windowStart;
  const yesterday = addDays(today, -1);
  if (from > yesterday) {
    return [];
  }

  // The empty alsoMetric adds no rows: only the window's rows are read.
  const active = new Set(
    activityRange(from, yesterday, '', store)
      .filter((row) => row.value > 0)
      .map((row) => row.date),
  );
  for (const badge of listEarnedBadges(store)) {
    active.add(localDateKey(badge.earnedAt));
  }

  const days: string[] = [];
  for (let day = from; day <= yesterday; day = addDays(day, 1)) {
    if (active.has(day)) {
      days.push(day);
    }
  }
  return days;
}

/**
 * Whether `date` still has activity in the store. Read right before a request and before the state is written: a day
 * wiped by «مسح كل البيانات» in the meantime has none, so it is not sent and nothing is written back.
 */
export function dayHasActivity(store: RewardsStore, date: string): boolean {
  const positive = activityRange(date, date, '', store).some((row) => row.value > 0);
  return positive || listEarnedBadges(store).some((badge) => localDateKey(badge.earnedAt) === date);
}
