import type { SqlExecutor } from '@/core/db/sql-executor';
import { openUserDb } from '@/core/db/user/open';
import { timesFor } from '@/features/salah/data/prayer-times';
import { savedPrayerCoordinates } from '@/features/salah/data/prayer-coordinates';

import { dailyValues, localDateKey, type RewardsStore } from './activity-repository';
import { METRICS } from './metrics';
import { readPauses } from './pauses';
import { addDays, anchorDay, type PauseRange } from './streak';

type Coordinates = { lat: number; lng: number } | null;

/** How far back the credited days are read for a credit decision. */
const CREDIT_WINDOW_DAYS = 40;

/**
 * Whether `now` is before today's Dhuhr (Muslim 747). With a location, Dhuhr comes from the prayer times. Without one,
 * or when the time cannot be computed, the cut-off is 12:00 local time.
 */
export function isBeforeDhuhr(now: Date, coords: Coordinates): boolean {
  if (coords !== null) {
    const dhuhr = timesFor(now, coords).dhuhr.getTime();
    if (!Number.isNaN(dhuhr)) {
      return now.getTime() < dhuhr;
    }
  }
  return now.getHours() < 12;
}

/**
 * Picks the day a reading counts for. A reading after today is already credited counts for today. A first reading
 * before Dhuhr may make up yesterday, when yesterday is missing and the streak was alive the day before yesterday. The
 * first page made up counts for yesterday only; the next page read counts for today.
 */
export function chooseCreditDay(input: {
  today: string;
  beforeDhuhr: boolean;
  credited: ReadonlySet<string>;
  pauses: readonly PauseRange[];
}): { date: string; makeup: boolean } {
  const { today, beforeDhuhr, credited, pauses } = input;
  if (credited.has(today)) {
    return { date: today, makeup: false };
  }
  const yesterday = addDays(today, -1);
  const yesterdayFree = !credited.has(yesterday) && !pauses.some((range) => range.from <= yesterday && yesterday <= range.to);
  const aliveThroughDayBefore = anchorDay(addDays(today, -2), credited, pauses) !== null;
  if (yesterdayFree && beforeDhuhr && aliveThroughDayBefore) {
    return { date: yesterday, makeup: true };
  }
  return { date: today, makeup: false };
}

/**
 * Credits the reading of a mushaf page. It reads the credited days of the last 40 days, the pauses and the saved location,
 * chooses the day, and writes «reading_day» = 1 on it (and «reading_makeup» = 1 when made up), in one transaction. A
 * failed write is warned about and never breaks the reader; the chosen day is still returned.
 */
export function creditReading(store?: RewardsStore & { coords?: Coordinates }): { date: string; makeup: boolean } {
  const db: SqlExecutor = store?.db ?? openUserDb().executor;
  const now = store?.now ?? Date.now;
  const coords = store?.coords !== undefined ? store.coords : savedPrayerCoordinates();

  const at = now();
  const today = localDateKey(at);
  const windowStart = addDays(today, -(CREDIT_WINDOW_DAYS - 1));
  const creditedValues = dailyValues(METRICS.readingDay, windowStart, today, { db, now });
  const credited = new Set([...creditedValues].filter(([, value]) => value > 0).map(([date]) => date));

  const choice = chooseCreditDay({
    today,
    beforeDhuhr: isBeforeDhuhr(new Date(at), coords),
    credited,
    pauses: readPauses(),
  });

  try {
    db.transaction(() => {
      writeOne(db, choice.date, METRICS.readingDay, at);
      if (choice.makeup) {
        writeOne(db, choice.date, METRICS.readingMakeup, at);
      }
    });
  } catch (error) {
    console.warn('Reading credit was not recorded.', error);
  }
  return choice;
}

/** Sets a yes/no metric for one day to at least 1. Never lowers a value. */
function writeOne(db: SqlExecutor, date: string, metric: string, at: number): void {
  db.run(
    `INSERT INTO activity_days (date, metric, value, updated_at)
     VALUES (?, ?, 1, ?)
     ON CONFLICT(date, metric) DO UPDATE SET
       value = max(value, 1),
       updated_at = excluded.updated_at`,
    [date, metric, at],
  );
}
