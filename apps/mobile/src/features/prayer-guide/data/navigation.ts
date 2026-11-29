import { GUIDE_STEPS, type GuidePart } from './steps';

export type GuidePosition = { part: GuidePart; index: number };

/** The step before. Null on the first wudu step; the first salah step goes back to the last wudu step. */
export function previousPosition({ part, index }: GuidePosition): GuidePosition | null {
  if (index > 0) {
    return { part, index: index - 1 };
  }
  if (part === 'salah') {
    return { part: 'wudu', index: GUIDE_STEPS.wudu.length - 1 };
  }
  return null;
}

/** The step after. The last wudu step leads to the first salah step; null after the last salah step (the guide ends). */
export function nextPosition({ part, index }: GuidePosition): GuidePosition | null {
  if (index < GUIDE_STEPS[part].length - 1) {
    return { part, index: index + 1 };
  }
  return part === 'wudu' ? { part: 'salah', index: 0 } : null;
}

/** What the primary control says on this step. */
export function nextAction({ part, index }: GuidePosition): 'next' | 'toSalah' | 'finish' {
  if (index < GUIDE_STEPS[part].length - 1) {
    return 'next';
  }
  return part === 'wudu' ? 'toSalah' : 'finish';
}
