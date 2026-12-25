import type { PrayerTimesOutput } from './prayer-times';

/** `Date.getDay()` for a Friday: Sunday is 0. */
const FRIDAY = 5;

/**
 * The weekday in the prayer's own place, from Dhuhr's instant alone. When the phone's clock is near midday then, the phone
 * is in (or near) that place's zone and its day is right. Otherwise the place is a far city chosen by hand, and the UTC day
 * is its day: solar noon falls on the place's own date in UTC. The Swift targets repeat this rule (`prayerName`).
 * shortcut: a city at the date line (Samoa, Tonga, Fiji) chosen from far away can be a day off; fix with city time zones.
 */
function weekdayAtNoon(at: Date): number {
  return Math.abs(at.getHours() - 12) <= 3 ? at.getDay() : at.getUTCDay();
}

/** Noon on the phone's day, for a label with no prayer time behind it. */
export function noonOf(day: Date): Date {
  return new Date(day.getFullYear(), day.getMonth(), day.getDate(), 12);
}

/** Whether a prayer at its own time is the Friday prayer: Dhuhr on a Friday. */
export function isJumuah(name: keyof PrayerTimesOutput, at: Date): boolean {
  return name === 'dhuhr' && weekdayAtNoon(at) === FRIDAY;
}

/**
 * The i18n key of a prayer's name at its own time: on a Friday, Dhuhr is «الجمعة». Only the name changes; the key, the
 * bell and the time stay Dhuhr's. Pass the prayer's time, not the clock: the next prayer can fall on another day.
 */
export function prayerNameKey<Name extends keyof PrayerTimesOutput>(name: Name, at: Date) {
  return isJumuah(name, at) ? 'home.salah.jumuah' : (`home.salah.${name}` as const);
}
