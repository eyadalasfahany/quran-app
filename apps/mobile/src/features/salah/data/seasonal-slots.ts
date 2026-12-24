import { getHijriAdjustDays } from '@/features/hijri/data/adjustment';
import { shiftLocalDay, toHijri } from '@/features/hijri/data/hijri-date';
import { SEASONAL_ROLLING_NIGHTS } from '@/features/notifications/budget';

import { getBellEnabled } from './bells';

const RAMADAN = 9;
/** The first Taraweeh night is within this many days: the same window `seasonalFires` schedules in full (ADR 0144). */
const TARAWEEH_SEASON_DAYS = 4;

/** Whether Ramadan is here or starts within the season window, so the Taraweeh window is the full one. */
function taraweehInSeason(now: Date): boolean {
  const adjust = getHijriAdjustDays();
  return (
    toHijri(now, adjust)?.month === RAMADAN || toHijri(shiftLocalDay(now, TARAWEEH_SEASON_DAYS), adjust)?.month === RAMADAN
  );
}

/**
 * The Azkar share the seasonal reminders hold while their bells are on (ADR 0144). Counted at the iOS window, and needs no
 * location: an upper bound, so a planned window is never over-scheduled.
 */
export function seasonalSlotsUsed(now: Date = new Date()): number {
  let slots = 0;
  if (getBellEnabled('lastThird')) {
    slots += SEASONAL_ROLLING_NIGHTS;
  }
  if (getBellEnabled('taraweeh')) {
    slots += taraweehInSeason(now) ? SEASONAL_ROLLING_NIGHTS : 1;
  }
  if (getBellEnabled('zakatFitr')) {
    slots += 1;
  }
  if (getBellEnabled('eid')) {
    slots += 1;
  }
  return slots;
}
