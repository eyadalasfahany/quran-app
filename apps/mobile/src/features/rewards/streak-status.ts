import type { StreakId, StreaksView } from './state/contract';
import type { TranslationKey } from './translation-key';

export type StatusIcon = 'check' | 'moon' | 'sun' | 'book';

export type StreakStatus = {
  key: TranslationKey;
  done: boolean;
  /** The day has not started: the card shows «ابدأ اليوم» in place of the number. */
  start: boolean;
  icon: StatusIcon | null;
};

/**
 * The line under a streak's number, its icon, and whether the streak is still to start. Reading is done with one page;
 * Azkar with both the morning and the evening sessions.
 */
export function streakStatus(streak: StreakId, view: StreaksView): StreakStatus {
  if (streak === 'reading') {
    const summary = view.reading;
    if (summary.todayDone) {
      return { key: 'rewards.streak.doneReading', done: true, start: false, icon: 'check' };
    }
    if (summary.current === 0) {
      return { key: 'rewards.streak.startReading', done: false, start: true, icon: 'book' };
    }
    if (summary.atRisk === 'makeup') {
      return { key: 'rewards.streak.makeup', done: false, start: false, icon: null };
    }
    return { key: 'rewards.streak.leftReading', done: false, start: false, icon: null };
  }
  if (view.azkar.todayDone) {
    return { key: 'rewards.streak.doneAzkar', done: true, start: false, icon: 'check' };
  }
  const { morning, evening } = view.azkarToday;
  if (view.azkar.current === 0 && !morning && !evening) {
    return { key: 'rewards.streak.startAzkar', done: false, start: true, icon: 'sun' };
  }
  if (!morning && !evening) {
    return { key: 'rewards.streak.leftBoth', done: false, start: false, icon: 'sun' };
  }
  return morning
    ? { key: 'rewards.streak.leftEvening', done: false, start: false, icon: 'moon' }
    : { key: 'rewards.streak.leftMorning', done: false, start: false, icon: 'sun' };
}
