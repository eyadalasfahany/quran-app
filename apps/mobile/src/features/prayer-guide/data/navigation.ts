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

const GUIDE_PARTS: readonly GuidePart[] = ['wudu', 'salah', 'nafl', 'fiqh'];

/**
 * The position a `/prayer-guide?part=<part>&step=<id>` link opens (ADR 0159 §6). A bad part is ignored (null: the guide
 * opens at its start). A part with a bad or missing step opens at the part's first step. A step is only looked up in
 * wudu, salah and nafl, the parts with steps.
 */
export function parsePrayerGuidePosition(part: string | string[] | undefined, step?: string | string[]): GuidePosition | null {
  const partValue = Array.isArray(part) ? part[0] : part;
  const guidePart = GUIDE_PARTS.find((candidate) => candidate === partValue);
  if (guidePart === undefined) {
    return null;
  }
  if (guidePart === 'fiqh') {
    return { part: 'fiqh', index: 0 };
  }

  const stepValue = Array.isArray(step) ? step[0] : step;
  const index = GUIDE_STEPS[guidePart].findIndex((item) => item.id === stepValue);
  return { part: guidePart, index: index < 0 ? 0 : index };
}
