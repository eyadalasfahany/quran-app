import { GUIDE_STEPS, type GuidePart } from './steps';

export type GuidePosition = { part: GuidePart; index: number };

/** Steps in a part. Fiqh topics come from the installed pack, so their count is passed in. */
function partLength(part: GuidePart, fiqhCount: number): number {
  return part === 'fiqh' ? fiqhCount : GUIDE_STEPS[part].length;
}

/** The step before. Null on the first wudu step, the first nafl step and the first fiqh topic; the first salah step goes back to the last wudu step. */
export function previousPosition({ part, index }: GuidePosition): GuidePosition | null {
  if (index > 0) {
    return { part, index: index - 1 };
  }
  if (part === 'salah') {
    return { part: 'wudu', index: GUIDE_STEPS.wudu.length - 1 };
  }
  return null;
}

/**
 * The step after. The last wudu step leads to the first salah step; null after the last salah step, the last nafl step
 * and the last fiqh topic (the guide ends). Nafl and fiqh never chain into or out of the other parts (ADR 0154).
 */
export function nextPosition({ part, index }: GuidePosition, fiqhCount = 0): GuidePosition | null {
  if (index < partLength(part, fiqhCount) - 1) {
    return { part, index: index + 1 };
  }
  return part === 'wudu' ? { part: 'salah', index: 0 } : null;
}

/** What the primary control says on this step. */
export function nextAction({ part, index }: GuidePosition, fiqhCount = 0): 'next' | 'nextTopic' | 'toSalah' | 'finish' {
  if (index < partLength(part, fiqhCount) - 1) {
    return part === 'fiqh' ? 'nextTopic' : 'next';
  }
  return part === 'wudu' ? 'toSalah' : 'finish';
}
