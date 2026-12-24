import { shiftLocalDay, toHijri } from '@/features/hijri/data/hijri-date';

import { timesFor } from './prayer-times';
import { eidNameOf, eidPrayerStart, lastThirdOfNight, type EidName, type SeasonalRowKey } from './seasonal-times';

/**
 * The fire times of the seasonal reminders (ADR 0144): pure, from the same engine as the times card. Each is a plain
 * date, so the sync can schedule it like a prayer. Every date is strictly after `now`.
 */

/** Taraweeh starts this long after Isha. Its reminder fires then (ADR 0144). */
const TARAWEEH_AFTER_ISHA_MINUTES = 15;
/** The Eid reminder fires this long before the Eid prayer's time begins. */
const EID_BEFORE_START_MINUTES = 30;
/** The Zakat al-Fitr reminder fires at 09:00 on the day before Eid. */
const ZAKAT_HOUR = 9;
/** A Taraweeh reminder is "in season" when its night is this close: then the full window is scheduled. */
const IN_SEASON_MS = 3 * 24 * 60 * 60 * 1000;
const MINUTE_MS = 60_000;
const RAMADAN = 9;
const SHAWWAL = 10;
/** How far ahead the scans look: past one full year, so the next Eid or Ramadan is always found. */
const SCAN_DAYS = 400;

export interface SeasonalFire {
  key: SeasonalRowKey;
  date: Date;
  /** The Eid prayer's start, for the Eid reminder's copy. */
  eid?: { name: EidName; start: Date };
}

type Coords = { lat: number; lng: number };

/** The evenings from yesterday on whose last third is still ahead of `now`, the first `nights` of them. */
function lastThirdFires(now: Date, nights: number, coords: Coords): Date[] {
  const fires: Date[] = [];
  for (let offset = -1; offset <= SCAN_DAYS && fires.length < nights; offset += 1) {
    const fire = lastThirdOfNight(shiftLocalDay(now, offset), coords);
    if (fire.getTime() > now.getTime()) {
      fires.push(fire);
    }
  }
  return fires;
}

/** The Taraweeh nights: evenings whose following day is in Ramadan, with the reminder still ahead, the first `nights`. */
function taraweehNights(now: Date, adjustDays: number, nights: number, coords: Coords): Date[] {
  const evenings: Date[] = [];
  for (let offset = -1; offset <= SCAN_DAYS && evenings.length < nights; offset += 1) {
    const evening = shiftLocalDay(now, offset);
    if (toHijri(shiftLocalDay(evening, 1), adjustDays)?.month !== RAMADAN) {
      // The run of Taraweeh nights ends with Ramadan: stop, so next year's Ramadan is not pulled in.
      if (evenings.length > 0) {
        break;
      }
      continue;
    }
    const fire = timesFor(evening, coords).isha.getTime() + TARAWEEH_AFTER_ISHA_MINUTES * MINUTE_MS;
    if (fire > now.getTime()) {
      evenings.push(evening);
    }
  }
  return evenings;
}

/** The Taraweeh fires: the full window in season (the first night within 3 days), otherwise only the first night. */
function taraweehFires(now: Date, adjustDays: number, nights: number, coords: Coords): Date[] {
  const [first] = taraweehNights(now, adjustDays, 1, coords);
  if (first === undefined) {
    return [];
  }
  const firstFire = timesFor(first, coords).isha.getTime() + TARAWEEH_AFTER_ISHA_MINUTES * MINUTE_MS;
  const inSeason = firstFire - now.getTime() <= IN_SEASON_MS;
  const evenings = inSeason ? taraweehNights(now, adjustDays, nights, coords) : [first];
  return evenings.map((evening) => new Date(timesFor(evening, coords).isha.getTime() + TARAWEEH_AFTER_ISHA_MINUTES * MINUTE_MS));
}

/** 09:00 on the day before the next 1 Shawwal. A time already past moves on to the Eid after it (next year's). */
function zakatFireDate(now: Date, adjustDays: number): Date | null {
  for (let offset = 0; offset <= SCAN_DAYS; offset += 1) {
    const eid = shiftLocalDay(now, offset);
    const hijri = toHijri(eid, adjustDays);
    if (hijri?.month === SHAWWAL && hijri.day === 1) {
      const fire = new Date(eid.getFullYear(), eid.getMonth(), eid.getDate() - 1, ZAKAT_HOUR, 0, 0, 0);
      if (fire.getTime() > now.getTime()) {
        return fire;
      }
    }
  }
  return null;
}

/** 30 minutes before the start of the next Eid prayer (either one) whose reminder is still ahead. */
function eidFire(now: Date, adjustDays: number, coords: Coords): SeasonalFire | null {
  for (let offset = 0; offset <= SCAN_DAYS; offset += 1) {
    const day = shiftLocalDay(now, offset);
    const name = eidNameOf(toHijri(day, adjustDays));
    if (name === null) {
      continue;
    }
    const start = eidPrayerStart(timesFor(day, coords));
    const date = new Date(start.getTime() - EID_BEFORE_START_MINUTES * MINUTE_MS);
    if (date.getTime() > now.getTime()) {
      return { key: 'eid', date, eid: { name, start } };
    }
  }
  return null;
}

/**
 * The seasonal reminders to schedule (ADR 0144): only the enabled rows, and only their next fires. Without coordinates
 * there are none. Without a platform calendar only the last third of the night can be scheduled.
 *
 * `nights` is the rolling window for the nightly reminders (the last third, and Taraweeh while in season). Zakat al-Fitr and
 * the Eid prayer take one fire each.
 */
export function seasonalFires(
  enabled: readonly SeasonalRowKey[],
  now: Date,
  coords: Coords | null,
  adjustDays: number,
  nights: number,
): SeasonalFire[] {
  if (coords === null || enabled.length === 0 || nights <= 0) {
    return [];
  }

  const fires: SeasonalFire[] = [];
  if (enabled.includes('lastThird')) {
    for (const date of lastThirdFires(now, nights, coords)) {
      fires.push({ key: 'lastThird', date });
    }
  }
  if (toHijri(now, adjustDays) === null) {
    return fires;
  }
  if (enabled.includes('taraweeh')) {
    for (const date of taraweehFires(now, adjustDays, nights, coords)) {
      fires.push({ key: 'taraweeh', date });
    }
  }
  if (enabled.includes('zakatFitr')) {
    const date = zakatFireDate(now, adjustDays);
    if (date !== null) {
      fires.push({ key: 'zakatFitr', date });
    }
  }
  if (enabled.includes('eid')) {
    const fire = eidFire(now, adjustDays, coords);
    if (fire !== null) {
      fires.push(fire);
    }
  }
  return fires;
}
