import type { PrayerTimesOutput } from './prayer-times';

/** `Date.getDay()` for a Friday: Sunday is 0. */
const FRIDAY = 5;

/** Whether a prayer at its own time is the Friday prayer: Dhuhr on a Friday. */
export function isJumuah(name: keyof PrayerTimesOutput, at: Date): boolean {
  return name === 'dhuhr' && at.getDay() === FRIDAY;
}

/**
 * The i18n key of a prayer's name at its own time: on a Friday, Dhuhr is «الجمعة». Only the name changes; the key, the
 * bell and the time stay Dhuhr's. Pass the prayer's time, not the clock: the next prayer can fall on another day.
 */
export function prayerNameKey<Name extends keyof PrayerTimesOutput>(name: Name, at: Date) {
  return isJumuah(name, at) ? 'home.salah.jumuah' : (`home.salah.${name}` as const);
}
