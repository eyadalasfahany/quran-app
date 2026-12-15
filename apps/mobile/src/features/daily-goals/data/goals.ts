import { storage, storageKeys } from '@/core/storage/mmkv';

/** The misbaha goal a user gets when they first switch it on (the Sibha frame's 100). */
export const MISBAHA_GOAL_DEFAULT = 100;
export const MISBAHA_GOAL_MIN = 1;
export const MISBAHA_GOAL_MAX = 9999;

/** The pages-a-day goal (ADR 0118). The default of 1 page makes a streak mean "days you read". */
export const PAGES_GOAL_DEFAULT = 1;
export const PAGES_GOAL_MIN = 1;
export const PAGES_GOAL_MAX = 604;

/**
 * The daily goals the user chose (ADR 0034 §5). Nothing is tracked until it is switched on: `wird` is the Khatma's
 * pages for today, `sessions` are Azkar session category ids, and `misbahaTarget` is the misbaha goal (null when off).
 * `pagesTarget` is the pages-read-a-day goal of the reading statistics (ADR 0118); it is not in the daily progress ring.
 * `pagesHistory` keeps each change of the pages goal with its local date, so a past day is judged by the goal in force
 * on that day (developer, 15 Dec 2026). Sorted ascending by `from`, at most one entry per date.
 */
export type DailyGoals = {
  wird: boolean;
  sessions: string[];
  misbahaTarget: number | null;
  pagesTarget: number;
  pagesHistory: { from: string; target: number }[];
};

export const NO_DAILY_GOALS: DailyGoals = {
  misbahaTarget: null,
  pagesHistory: [],
  pagesTarget: PAGES_GOAL_DEFAULT,
  sessions: [],
  wird: false,
};

function isGoalNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= MISBAHA_GOAL_MIN && value <= MISBAHA_GOAL_MAX;
}

function isPagesTarget(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= PAGES_GOAL_MIN && value <= PAGES_GOAL_MAX;
}

/** A real calendar date written as local YYYY-MM-DD. */
function isDateString(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const [year, month, day] = value.split('-').map(Number) as [number, number, number];
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.toISOString().slice(0, 10) === value;
}

/** Keeps the valid entries, one per date (the last wins), sorted by date. */
function parsePagesHistory(value: unknown): DailyGoals['pagesHistory'] {
  if (!Array.isArray(value)) {
    return [];
  }
  const byDate = new Map<string, number>();
  for (const entry of value as unknown[]) {
    if (entry === null || typeof entry !== 'object') {
      continue;
    }
    const { from, target } = entry as Record<string, unknown>;
    if (isDateString(from) && isPagesTarget(target)) {
      byDate.set(from, target);
    }
  }
  return [...byDate.entries()]
    .map(([from, target]) => ({ from, target }))
    .sort((a, b) => (a.from < b.from ? -1 : a.from > b.from ? 1 : 0));
}

/** The saved goals, or none for a missing or damaged value. Each field is checked on its own. */
export function parseDailyGoals(raw: string | undefined): DailyGoals {
  if (raw === undefined) {
    return NO_DAILY_GOALS;
  }
  try {
    const parsed = JSON.parse(raw) as Partial<Record<keyof DailyGoals, unknown>>;
    const sessions = Array.isArray(parsed.sessions)
      ? [...new Set(parsed.sessions.filter((id): id is string => typeof id === 'string'))]
      : [];
    return {
      misbahaTarget: isGoalNumber(parsed.misbahaTarget) ? parsed.misbahaTarget : null,
      pagesHistory: parsePagesHistory(parsed.pagesHistory),
      pagesTarget: isPagesTarget(parsed.pagesTarget) ? parsed.pagesTarget : PAGES_GOAL_DEFAULT,
      sessions,
      wird: parsed.wird === true,
    };
  } catch {
    return NO_DAILY_GOALS;
  }
}

export function readDailyGoals(): DailyGoals {
  return parseDailyGoals(storage.getString(storageKeys.dailyGoals));
}

export function saveDailyGoals(goals: DailyGoals): void {
  storage.set(storageKeys.dailyGoals, JSON.stringify(goals));
}

export function setWirdGoal(goals: DailyGoals, on: boolean): DailyGoals {
  return { ...goals, wird: on };
}

/** Tracks an Azkar session for the day, or stops tracking it. Each session appears once. */
export function setSessionGoal(goals: DailyGoals, sessionId: string, on: boolean): DailyGoals {
  const others = goals.sessions.filter((id) => id !== sessionId);
  return { ...goals, sessions: on ? [...others, sessionId] : others };
}

/** Switches the misbaha goal on at the default, or off. */
export function setMisbahaGoalOn(goals: DailyGoals, on: boolean): DailyGoals {
  return {
    ...goals,
    misbahaTarget: on ? (goals.misbahaTarget ?? MISBAHA_GOAL_DEFAULT) : null,
  };
}

/** One step of the misbaha goal stepper, kept within its range. An off goal does not move. */
export function stepMisbahaGoal(goals: DailyGoals, step: number): DailyGoals {
  if (goals.misbahaTarget === null) {
    return goals;
  }
  const next = Math.min(MISBAHA_GOAL_MAX, Math.max(MISBAHA_GOAL_MIN, goals.misbahaTarget + step));
  return { ...goals, misbahaTarget: next };
}

/**
 * One step of the pages goal, kept within its range (ADR 0118). The new value is saved in `pagesHistory` from `today`, so
 * earlier days keep the goal they had. A step that does not change the value (clamped) returns the goals unchanged.
 */
export function stepPagesTarget(goals: DailyGoals, step: number, today: string): DailyGoals {
  const next = Math.min(PAGES_GOAL_MAX, Math.max(PAGES_GOAL_MIN, goals.pagesTarget + step));
  if (next === goals.pagesTarget) {
    return goals;
  }
  // A save from before the history had one goal for every past day: keep it for them before the first change.
  const base =
    goals.pagesHistory.length === 0 && goals.pagesTarget !== PAGES_GOAL_DEFAULT
      ? [{ from: '1970-01-01', target: goals.pagesTarget }]
      : goals.pagesHistory;
  const others = base.filter((entry) => entry.from !== today);
  const pagesHistory = [...others, { from: today, target: next }].sort((a, b) =>
    a.from < b.from ? -1 : a.from > b.from ? 1 : 0,
  );
  return { ...goals, pagesHistory, pagesTarget: next };
}

/**
 * The pages goal in force on a local date (developer, 15 Dec 2026): the last change on or before it. Before the first
 * change the goal was the default; with no history at all (saves from before the history) it is the current goal.
 * Pass today for today's date and the current goal comes back.
 */
export function pagesGoalOn(goals: Pick<DailyGoals, 'pagesTarget' | 'pagesHistory'>, date: string): number {
  if (goals.pagesHistory.length === 0) {
    return goals.pagesTarget;
  }
  let target = PAGES_GOAL_DEFAULT;
  for (const entry of goals.pagesHistory) {
    if (entry.from > date) {
      break;
    }
    target = entry.target;
  }
  return target;
}
