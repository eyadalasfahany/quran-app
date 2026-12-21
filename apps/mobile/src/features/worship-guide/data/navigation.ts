import { WORSHIP_STEPS, type GuideTab } from './steps';

/** The step before, or null on the first step. */
export function previousIndex(index: number): number | null {
  return index > 0 ? index - 1 : null;
}

/** The step after, or null on the last step of the tab. */
export function nextIndex(tab: GuideTab, index: number): number | null {
  return index < WORSHIP_STEPS[tab].length - 1 ? index + 1 : null;
}

/** What the primary control says on this step: «الخطوة التالية», or «تم» on the last one. */
export function nextAction(tab: GuideTab, index: number): 'next' | 'finish' {
  return nextIndex(tab, index) === null ? 'finish' : 'next';
}
