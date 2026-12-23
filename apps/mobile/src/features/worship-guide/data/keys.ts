import type ar from '@/core/i18n/locales/ar.json';

import type { GuideTab } from './steps';

type StepIdOf<T extends GuideTab> = keyof (typeof ar.worshipGuide)[T]['steps'] & string;

/** Every title key of the worship guide's steps, typed against the Arabic catalogue (a tab's id only in its own tab). */
export type WorshipStepTitleKey = { [T in GuideTab]: `worshipGuide.${T}.steps.${StepIdOf<T>}.title` }[GuideTab];

/** The locale key of a step's title: `worshipGuide.<tab>.steps.<id>.title`. */
export function worshipStepTitleKey(tab: GuideTab, id: string): WorshipStepTitleKey {
  return `worshipGuide.${tab}.steps.${id}.title` as WorshipStepTitleKey;
}
