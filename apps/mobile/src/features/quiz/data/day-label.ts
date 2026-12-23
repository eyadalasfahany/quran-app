import type { TFunction } from 'i18next';

import { getLocale, type Locale } from '@/core/i18n';
import { formatHijriDate } from '@/core/i18n/dates';
import { localDateKey } from '@/features/rewards/data/activity-repository';

export type DayKind = 'today' | 'yesterday' | 'earlier';

/** Whether an answer was given today, yesterday or before, by the local calendar day. */
export function dayKindOf(answeredAt: number, now: number): DayKind {
  const key = localDateKey(answeredAt);
  if (key === localDateKey(now)) {
    return 'today';
  }
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  return key === localDateKey(yesterday.getTime()) ? 'yesterday' : 'earlier';
}

/** «اليوم», «أمس», or the Hijri date the app shows elsewhere for an earlier day (docs/plans/quiz.md §3, «إجاباتي السابقة»). */
export function answerDayLabel(t: TFunction, answeredAt: number, now: number, locale: Locale = getLocale()): string {
  const kind = dayKindOf(answeredAt, now);
  if (kind === 'today') {
    return t('quiz.answers.today');
  }
  if (kind === 'yesterday') {
    return t('quiz.answers.yesterday');
  }
  return formatHijriDate(new Date(answeredAt), locale);
}
