import type { DayState } from './data/streak';
import type { StreakId } from './state/contract';
import type { TranslationKey } from './translation-key';

/**
 * What a day is called for each streak. Reading has a made-up day before noon; Azkar has none, and says «أتممت» and «لم تتم»
 * where reading says «قرأت» and «لم تقرأ». A day with no state (before the first use, or a future day) has no name: it is
 * never announced as missed.
 */
const READING_LABELS = {
  read: 'rewards.day.read',
  makeup: 'rewards.day.makeup',
  paused: 'rewards.day.paused',
  missed: 'rewards.day.missed',
  today: 'rewards.day.today',
} as const satisfies Partial<Record<DayState, TranslationKey>>;

const AZKAR_LABELS = {
  read: 'rewards.day.done',
  makeup: 'rewards.day.done',
  paused: 'rewards.day.paused',
  missed: 'rewards.day.notDone',
  today: 'rewards.day.today',
} as const satisfies Partial<Record<DayState, TranslationKey>>;

/** The name of a day in a streak, or null for a day with no state. */
export function dayLabelKey(streak: StreakId, state: DayState): TranslationKey | null {
  if (state === 'none') {
    return null;
  }
  return streak === 'reading' ? READING_LABELS[state] : AZKAR_LABELS[state];
}

/** The marks the legend explains, for each streak (reading has the made-up day; Azkar does not). */
export function legendStates(streak: StreakId): readonly DayState[] {
  return streak === 'reading' ? ['read', 'makeup', 'paused', 'missed'] : ['read', 'paused', 'missed'];
}
