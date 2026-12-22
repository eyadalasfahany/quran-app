import type { SqlExecutor } from '@/core/db/sql-executor';
import { readPauses, activePause } from '../data/pauses';
import { datesWithMetric, localDateKey, type RewardsStore } from '../data/activity-repository';
import { METRICS, METRIC_PREFIXES, metricId } from '../data/metrics';
import { isBeforeDhuhr } from '../data/reading-credit';
import type { StreakInput } from '../data/snapshot';
import { bothDone, computeStreak, monthDayStates, type StreakSummary } from '../data/streak';
import { timesFor } from '@/features/salah/data/prayer-times';
import type { StreakId, StreakMonth, StreaksView } from './contract';

type Coordinates = { lat: number; lng: number } | null;

export const MORNING_METRIC = metricId(METRIC_PREFIXES.azkarSession, 'morning');
export const EVENING_METRIC = metricId(METRIC_PREFIXES.azkarSession, 'evening');

/** The Azkar streak's days: the morning and the evening both finished that day. */
export function azkarDays(store: RewardsStore): string[] {
  return bothDone(datesWithMetric(MORNING_METRIC, store), datesWithMetric(EVENING_METRIC, store));
}

/**
 * Both streaks, read from `activity_days` and the pauses only: no badge table is read, so Home never pays for the badge
 * snapshot. `longest` is what the badge rules need.
 */
export function buildStreaks(input: { db: SqlExecutor; now: number; coords: Coordinates }): {
  view: StreaksView;
  longest: StreakInput;
} {
  const store: RewardsStore = { db: input.db, now: () => input.now };
  const today = localDateKey(input.now);
  const pauses = readPauses();
  const beforeDhuhr = isBeforeDhuhr(new Date(input.now), input.coords);
  const reading: StreakSummary = computeStreak({
    credited: datesWithMetric(METRICS.readingDay, store),
    pauses,
    today,
    beforeDhuhr,
    allowMakeup: true,
  });
  const morning = datesWithMetric(MORNING_METRIC, store);
  const evening = datesWithMetric(EVENING_METRIC, store);
  const azkar: StreakSummary = computeStreak({
    credited: bothDone(morning, evening),
    pauses,
    today,
    beforeDhuhr,
    allowMakeup: false,
  });
  return {
    view: {
      reading,
      azkar,
      azkarToday: { morning: morning.includes(today), evening: evening.includes(today) },
      activePause: activePause(today),
    },
    longest: { readingLongest: reading.longest, azkarLongest: azkar.longest },
  };
}

/** One month of a streak's calendar, for the screen. */
export function streakMonth(input: {
  db: SqlExecutor;
  now: number;
  streak: StreakId;
  year: number;
  month: number;
}): StreakMonth {
  const store: RewardsStore = { db: input.db, now: () => input.now };
  const isReading = input.streak === 'reading';
  const states = monthDayStates({
    year: input.year,
    month: input.month,
    credited: isReading ? datesWithMetric(METRICS.readingDay, store) : azkarDays(store),
    makeups: isReading ? datesWithMetric(METRICS.readingMakeup, store) : [],
    pauses: readPauses(),
    today: localDateKey(input.now),
  });
  return { year: input.year, month: input.month, states };
}

/** The Dhuhr of a local day: from the saved location when there is one, else 12:00 local (as `isBeforeDhuhr`). */
function dhuhrOf(day: Date, coords: Coordinates): Date {
  if (coords !== null) {
    const dhuhr = timesFor(day, coords).dhuhr;
    if (!Number.isNaN(dhuhr.getTime())) {
      return dhuhr;
    }
  }
  return new Date(day.getFullYear(), day.getMonth(), day.getDate(), 12, 0, 0, 0);
}

/**
 * The next moment the streak view can change while the app is open: the next local midnight, or today's Dhuhr when it has
 * not passed yet. (After Dhuhr only midnight is left.)
 */
export function nextBoundary(now: Date, coords: Coordinates): Date {
  const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0, 0);
  const dhuhr = dhuhrOf(now, coords);
  return dhuhr.getTime() > now.getTime() && dhuhr.getTime() < midnight.getTime() ? dhuhr : midnight;
}
