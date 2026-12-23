import type { BadgeRule } from './catalog-types';
import { MUSHAF_PAGE_COUNT, type RewardsSnapshot } from './snapshot';

export type RuleValue = {
  /** Not capped: the caller caps it at the target. */
  value: number;
  target: number;
};

/** The first day of the last ten nights of Ramadan (the 21st): 9 days in a 29-day month, 10 in a 30-day month. */
const LAST_TEN_FIRST_DAY = 21;

/** The days in a Hijri month the rule names, for one year. Null when the month's length is not known. */
function requiredDays(
  days: readonly number[] | 'all' | 'lastTen',
  length: number | undefined,
): readonly number[] | null {
  if (typeof days !== 'string' && Array.isArray(days)) {
    return days;
  }
  if (length === undefined) {
    return null;
  }
  const first = days === 'all' ? 1 : LAST_TEN_FIRST_DAY;
  return Array.from({ length: length - first + 1 }, (_, index) => first + index);
}

function hijriDaysValue(snapshot: RewardsSnapshot, month: number, days: readonly number[] | 'all' | 'lastTen'): RuleValue {
  const fallbackTarget = typeof days === 'string' ? (days === 'lastTen' ? 10 : 30) : days.length;
  let best: RuleValue = { value: 0, target: fallbackTarget };
  for (const [key, read] of snapshot.hijriReadDays) {
    if (Number(key.split('-')[1]) !== month) {
      continue;
    }
    const length = snapshot.hijriMonthLengths.get(key);
    const required = requiredDays(days, length);
    if (required === null) {
      continue;
    }
    const got = required.filter((day) => read.has(day)).length;
    // The year nearest to complete, not the one with most days: 29 of 29 beats 29 of 30.
    if (got * best.target > best.value * required.length) {
      best = { value: got, target: required.length };
    }
  }
  return best;
}

/** The largest number of reading days of one Hijri month across the years the reader has. */
function hijriMonthDaysValue(snapshot: RewardsSnapshot, month: number): number {
  let best = 0;
  for (const [key, read] of snapshot.hijriReadDays) {
    if (Number(key.split('-')[1]) === month) {
      best = Math.max(best, read.size);
    }
  }
  return best;
}

/** The largest number of pages whose day falls in one window of `days` consecutive days (sorted day indexes). */
function bestWindow(dayIndexes: readonly number[], days: number): number {
  let best = 0;
  let end = 0;
  for (let start = 0; start < dayIndexes.length; start += 1) {
    const first = dayIndexes[start] ?? 0;
    if (end < start) {
      end = start;
    }
    while (end < dayIndexes.length && (dayIndexes[end] ?? 0) - first < days) {
      end += 1;
    }
    best = Math.max(best, end - start);
  }
  return best;
}

function leastReadPageCount(snapshot: RewardsSnapshot): number {
  if (snapshot.readPages.size < MUSHAF_PAGE_COUNT) {
    return 0;
  }
  let least = Number.POSITIVE_INFINITY;
  for (let page = 1; page <= MUSHAF_PAGE_COUNT; page += 1) {
    least = Math.min(least, snapshot.readPages.get(page)?.timesRead ?? 0);
  }
  return Number.isFinite(least) ? least : 0;
}

function countPagesInRange(snapshot: RewardsSnapshot, from: number, to: number): number {
  let read = 0;
  for (let page = from; page <= to; page += 1) {
    if (snapshot.readPages.has(page)) {
      read += 1;
    }
  }
  return read;
}

function metricsWithPrefix(snapshot: RewardsSnapshot, prefix: string): [string, number][] {
  const found: [string, number][] = [];
  for (const [metric, totals] of snapshot.metrics) {
    if (metric.startsWith(prefix)) {
      found.push([metric, totals.total]);
    }
  }
  return found;
}

function presenceValue(snapshot: RewardsSnapshot, source: keyof RewardsSnapshot['presence']): number {
  return snapshot.presence[source] > 0 ? 1 : 0;
}

/**
 * The value and target of one rule against a snapshot. The value is not capped here: `badgeProgress` caps it.
 * Every rule reads only the snapshot, so the catalog never touches a database while it is evaluated.
 */
export function ruleValue(rule: BadgeRule, snapshot: RewardsSnapshot): RuleValue {
  switch (rule.kind) {
    case 'sum': {
      const total = snapshot.metrics.get(rule.metric)?.total ?? 0;
      return { value: Math.floor(total / (rule.per ?? 1)), target: rule.target };
    }
    case 'sum-of':
      return {
        value: rule.metrics.reduce((total, metric) => total + (snapshot.metrics.get(metric)?.total ?? 0), 0),
        target: rule.target,
      };
    case 'best-day':
      return { value: snapshot.metrics.get(rule.metric)?.best ?? 0, target: rule.target };
    case 'day-count':
      return { value: snapshot.metrics.get(rule.metric)?.days ?? 0, target: rule.target };
    case 'distinct':
      return { value: metricsWithPrefix(snapshot, rule.prefix).length, target: rule.target };
    case 'sum-best-prefix': {
      const best = metricsWithPrefix(snapshot, rule.prefix).reduce((max, [, total]) => Math.max(max, total), 0);
      return { value: best, target: rule.target };
    }
    case 'pages-range':
      return { value: countPagesInRange(snapshot, rule.from, rule.to), target: rule.to - rule.from + 1 };
    case 'khatma-total': {
      const fullPlans = snapshot.fullPlanDays.length;
      return { value: Math.max(leastReadPageCount(snapshot), fullPlans), target: rule.target };
    }
    case 'khatma-ramadan': {
      let best = 0;
      for (const pages of snapshot.ramadanLastReadPages.values()) {
        best = Math.max(best, pages);
      }
      return { value: best, target: MUSHAF_PAGE_COUNT };
    }
    case 'khatma-window': {
      const fullInTime = snapshot.fullPlanDays.some((days) => days <= rule.days);
      // Earned when all 604 first reads, or all 604 last reads, fall within the window (a second khatma counts too).
      const inWindow = Math.max(bestWindow(snapshot.firstReadDays, rule.days), bestWindow(snapshot.lastReadDays, rule.days));
      return { value: fullInTime ? MUSHAF_PAGE_COUNT : inWindow, target: MUSHAF_PAGE_COUNT };
    }
    case 'streak':
      return {
        value: rule.source === 'reading' ? snapshot.streaks.readingLongest : snapshot.streaks.azkarLongest,
        target: rule.target,
      };
    case 'hijri-month-days':
      return { value: hijriMonthDaysValue(snapshot, rule.month), target: rule.target };
    case 'hijri-days':
      return hijriDaysValue(snapshot, rule.month, rule.days);
    case 'present':
      return { value: presenceValue(snapshot, rule.source), target: 1 };
    case 'flag':
      return { value: snapshot.prayerNotificationsOn ? 1 : 0, target: 1 };
    case 'quiz-run':
      return { value: snapshot.quiz.bestRun, target: rule.target };
    case 'quiz-total':
      return { value: snapshot.quiz.rightTotal, target: rule.target };
    case 'quiz-climb':
      return { value: snapshot.quiz.hardClimbs, target: rule.target };
    case 'quiz-category':
      return { value: snapshot.quiz.rightByCategory.get(rule.category) ?? 0, target: rule.target };
  }
}
