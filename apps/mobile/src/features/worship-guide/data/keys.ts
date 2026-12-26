import type ar from '@/core/i18n/locales/ar.json';

import type { GuideTab } from './steps';

type StepIdOf<T extends GuideTab> = keyof (typeof ar.worshipGuide)[T]['steps'] & string;

/** Every title key of the worship guide's steps, typed against the Arabic catalogue (a tab's id only in its own tab). */
export type WorshipStepTitleKey = { [T in GuideTab]: `worshipGuide.${T}.steps.${StepIdOf<T>}.title` }[GuideTab];

/** The locale key of a step's title: `worshipGuide.<tab>.steps.<id>.title`. */
export function worshipStepTitleKey(tab: GuideTab, id: string): WorshipStepTitleKey {
  return `worshipGuide.${tab}.steps.${id}.title` as WorshipStepTitleKey;
}

type BookIdKey = keyof (typeof ar.worshipGuide.books.titles) & string;

/** Every booklet title key, typed against the Arabic catalogue. */
export type WorshipBookTitleKey = `worshipGuide.books.titles.${BookIdKey}`;

/** The locale key of a booklet's title: `worshipGuide.books.titles.<id>` (ADR 0158). */
export function worshipBookTitleKey(id: string): WorshipBookTitleKey {
  return `worshipGuide.books.titles.${id}` as WorshipBookTitleKey;
}
