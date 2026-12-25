import { NIGHT_END_HOUR } from './progress';

/** The prayer times the pick reads; either may be missing (no location, or a polar day with no time). */
type DayTimes = { fajr?: Date | null; asr?: Date | null } | null;

// Without prayer times, the day splits at these local hours.
const FALLBACK_FAJR_HOUR = NIGHT_END_HOUR;
const FALLBACK_ASR_HOUR = 15;

function validTime(value: Date | null | undefined): value is Date {
  return value instanceof Date && !Number.isNaN(value.getTime());
}

/**
 * The Azkar category for this time of day (developer, 17 Dec 2026): the morning Azkar from Fajr until Asr, the evening
 * Azkar from Asr until the next Fajr. Without prayer times it uses 04:00 and 15:00 local.
 */
export function timeOfDayAzkarCategory(now: Date, times: DayTimes): 'morning' | 'evening' {
  const fajr = validTime(times?.fajr) ? times.fajr : new Date(now.getFullYear(), now.getMonth(), now.getDate(), FALLBACK_FAJR_HOUR);
  const asr = validTime(times?.asr) ? times.asr : new Date(now.getFullYear(), now.getMonth(), now.getDate(), FALLBACK_ASR_HOUR);
  return now >= fajr && now < asr ? 'morning' : 'evening';
}
