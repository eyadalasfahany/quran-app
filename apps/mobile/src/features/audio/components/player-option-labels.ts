import type { Locale } from '@/core/i18n/locale';
import { formatNumber } from '@/core/i18n/numbers';

import { verseNumberOf, type SurahVerse } from '../hooks/useSurahVerses';
import type { RepeatRange } from '../repeat';
import type { SleepMode } from '../sleep-timer';

// A narrow translator for the label helpers: passing i18next's fully typed `t` makes TypeScript infer across ~700
// typed keys and hit its depth limit (TS2589).
export type Translate = (key: string, options?: Record<string, unknown>) => string;

/** The first and last ayah numbers of the repeat range, or null when either ayah is not in the surah's verses. */
export function rangeNumbers(verses: readonly SurahVerse[], repeat: RepeatRange): { from: number; to: number } | null {
  const from = verseNumberOf(verses, repeat.fromVerseId);
  const to = verseNumberOf(verses, repeat.toVerseId);
  return from === undefined || to === undefined ? null : { from, to };
}

/**
 * The ayah range's text: the set range when there is one, otherwise the whole surah. With no surah loaded there is no
 * range to show.
 */
export function rangeText(
  verses: readonly SurahVerse[],
  repeat: RepeatRange | null,
  versesCount: number,
  t: Translate,
  locale: Locale,
): string {
  const numbers = repeat === null ? null : rangeNumbers(verses, repeat);
  if (numbers !== null) {
    return t('player.options.range', { from: formatNumber(numbers.from, locale), to: formatNumber(numbers.to, locale) });
  }
  if (versesCount > 0) {
    return t('player.options.range', { from: formatNumber(1, locale), to: formatNumber(versesCount, locale) });
  }
  return t('player.options.rangeEmpty');
}

/**
 * The repeat item's text. Off: the title. Set: «تكرار ٣×» (∞ as is), accented by the caller; the spoken label names
 * the count and the range shown beside it.
 */
export function repeatLabels(
  repeat: RepeatRange | null,
  rangeLabel: string,
  t: Translate,
  locale: Locale,
): { accessibilityLabel: string; label: string } {
  if (repeat === null) {
    return { accessibilityLabel: t('player.options.repeatLabel'), label: t('player.options.repeat') };
  }
  const count = repeat.count;
  const countText = count === Infinity ? t('player.repeat.forever') : t('player.repeat.times', { count: formatNumber(count, locale) });
  const spokenCount =
    count === Infinity
      ? t('player.repeat.spokenForever')
      : count === 1
        ? t('player.repeat.spokenOnce')
        : t('player.repeat.spokenTimes', { count: formatNumber(count, locale) });
  return {
    accessibilityLabel: t('player.repeat.spoken', { count: spokenCount, range: rangeLabel }),
    label: t('player.repeat.label', { count: countText }),
  };
}

/** The sleep item's text: its default title, or the armed state with the minutes left. */
export function sleepLabels(
  mode: SleepMode,
  remainingMinutes: number | null,
  t: Translate,
  locale: Locale,
): { armed: boolean; label: string; spoken: string } {
  if (mode === 'off') {
    return { armed: false, label: t('player.options.sleep'), spoken: '' };
  }
  if (mode === 'endOfSurah') {
    const state = t('player.sleep.endOfSurah');
    return { armed: true, label: state, spoken: state };
  }
  const minutes = formatNumber(remainingMinutes ?? 0, locale);
  return {
    armed: true,
    label: t('player.sleep.remaining', { minutes }),
    spoken: t('player.sleep.remainingLong', { minutes }),
  };
}
