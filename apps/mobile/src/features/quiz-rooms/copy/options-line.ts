import type { TFunction } from 'i18next';

import { formatNumber, type Locale } from '@/core/i18n';

import type { RoomOptionsView } from '../components/types';

/**
 * The one-line summary of a room's game: «فردي · ضد الوقت · ١٠ أسئلة · ١٠ ثوانٍ» (the frames' options line). Four parts,
 * in this order; categories and difficulty are not in the line. The plurals are the Arabic ones, from the number.
 */
export function optionsLine(options: RoomOptionsView, t: TFunction, locale: Locale): string {
  const parts = [
    t(options.teams ? 'quizRooms.teams.two' : 'quizRooms.teams.solo'),
    t(options.mode === 'fastest' ? 'quizRooms.mode.fastest' : 'quizRooms.mode.timed'),
    t('quizRooms.summary.questions', { count: options.questionCount, number: formatNumber(options.questionCount, locale) }),
    t('quizRooms.summary.seconds', { count: options.seconds, number: formatNumber(options.seconds, locale) }),
  ];
  return parts.join(t('quizRooms.separator'));
}
