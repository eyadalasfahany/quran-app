import { localDay } from '@/features/notifications/sync-state';
import { shiftLocalDay, toHijri, type HijriDate } from '@/features/hijri/data/hijri-date';

import { timesFor, type PrayerTimesOutput } from './prayer-times';

/** The Eid prayer starts this long after sunrise: a calculated time, the mosque's announcement comes first (ADR 0150). */
export const EID_AFTER_SUNRISE_MINUTES = 15;

const RAMADAN = 9;
const SHAWWAL = 10;
const DHUL_HIJJAH = 12;
const MINUTE_MS = 60_000;

export type SeasonalRowKey = 'taraweeh' | 'zakatFitr' | 'eid' | 'lastThird';
export type EidName = 'fitr' | 'adha';

export interface SeasonalTimes {
  title: 'night' | 'ramadan' | EidName;
  taraweeh: boolean;
  zakatFitr: boolean;
  eid: { name: EidName; start: Date } | null;
  /** The start of the last third of the night, floored to the minute (ADR 0150). */
  lastThird: Date;
}

/**
 * The start of the last third of the night that begins on `evening`'s Maghrib: Maghrib plus two thirds of the time to
 * the next Fajr, floored to the minute (ADR 0150). Seconds are dropped everywhere (ADR 0117).
 */
export function lastThirdOfNight(evening: Date, coords: { lat: number; lng: number }): Date {
  const maghrib = timesFor(evening, coords).maghrib.getTime();
  const fajrAfter = timesFor(shiftLocalDay(evening, 1), coords).fajr.getTime();
  return new Date(Math.floor((maghrib + (2 * (fajrAfter - maghrib)) / 3) / MINUTE_MS) * MINUTE_MS);
}

/** The Eid prayer's start: sunrise plus 15 minutes (ADR 0150). */
export function eidPrayerStart(times: Pick<PrayerTimesOutput, 'sunrise'>): Date {
  return new Date(times.sunrise.getTime() + EID_AFTER_SUNRISE_MINUTES * MINUTE_MS);
}

/** 1 Shawwal is Eid al-Fitr, 10 Dhul Hijjah is Eid al-Adha; any other day is not an Eid. */
export function eidNameOf(hijri: HijriDate | null): EidName | null {
  if (hijri?.month === SHAWWAL && hijri.day === 1) {
    return 'fitr';
  }
  if (hijri?.month === DHUL_HIJJAH && hijri.day === 10) {
    return 'adha';
  }
  return null;
}

/**
 * The seasonal rows for the Salah tab (ADR 0150). `times` is the prayer times of `now`'s local day. The night in progress
 * is the one whose evening has started: before Fajr it is last evening's. Dates follow the Hijri calendar and the user's
 * adjustment. With no platform calendar only the last third of the night is returned.
 */
export function seasonalTimes(
  now: Date,
  times: PrayerTimesOutput,
  coords: { lat: number; lng: number },
  adjustDays: number,
): SeasonalTimes {
  const timesOn = (day: Date): PrayerTimesOutput =>
    localDay(day) === localDay(now) ? times : timesFor(day, coords);
  const evening = now.getTime() < times.fajr.getTime() ? shiftLocalDay(now, -1) : now;

  const lastThird = lastThirdOfNight(evening, coords);

  const today = toHijri(now, adjustDays);
  const tomorrow = toHijri(shiftLocalDay(now, 1), adjustDays);
  const dayAfter = toHijri(shiftLocalDay(now, 2), adjustDays);
  if (today === null || tomorrow === null || dayAfter === null) {
    return { title: 'night', taraweeh: false, zakatFitr: false, eid: null, lastThird };
  }

  // The night comes before its day: the evening before 1 Ramadan has Taraweeh, the evening before Eid does not.
  const taraweeh = toHijri(shiftLocalDay(evening, 1), adjustDays)?.month === RAMADAN;

  const todayEid = eidNameOf(today);
  let eid: SeasonalTimes['eid'] = null;
  if (todayEid !== null && now.getTime() < times.dhuhr.getTime()) {
    eid = { name: todayEid, start: eidPrayerStart(times) };
  } else {
    const tomorrowEid = eidNameOf(tomorrow);
    if (tomorrowEid !== null) {
      eid = { name: tomorrowEid, start: eidPrayerStart(timesOn(shiftLocalDay(now, 1))) };
    }
  }

  const isFitrDay = (hijri: HijriDate) => hijri.month === SHAWWAL && hijri.day === 1;
  const zakatFitr =
    isFitrDay(tomorrow) || isFitrDay(dayAfter) || (isFitrDay(today) && now.getTime() < eidPrayerStart(times).getTime());

  const title = eid?.name ?? (today.month === RAMADAN || taraweeh ? 'ramadan' : 'night');

  return { title, taraweeh, zakatFitr, eid, lastThird };
}
