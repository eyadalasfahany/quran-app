import type { TFunction } from 'i18next';

import { formatNumber, type Locale } from '@/core/i18n';

/**
 * The line on the start button while someone is missing: «بانتظار خالد» for one, «بانتظار خالد وسارة» for two, and
 * «بانتظار 3 لاعبين» from three (the count, with the Arabic plural). Returns null when nobody is missing, so the button
 * can say «ابدأ» instead. Names are the display names (`memberDisplayName`), never the seats.
 */
export function waitingLine(names: readonly string[], t: TFunction, locale: Locale): string | null {
  if (names.length === 0) {
    return null;
  }
  if (names.length === 1) {
    return t('quizRooms.waiting.one', { name: names[0] });
  }
  if (names.length === 2) {
    return t('quizRooms.waiting.two', { first: names[0], second: names[1] });
  }
  return t('quizRooms.waiting.count', { count: names.length, number: formatNumber(names.length, locale) });
}
