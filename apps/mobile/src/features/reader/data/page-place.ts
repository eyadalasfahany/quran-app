// `rub_el_hizb` is the global quarter, 1..240. A hizb holds four quarters.
export function hizbPlace(rubElHizb: number): { hizb: number; quarter: number } {
  return {
    hizb: Math.ceil(rubElHizb / 4),
    quarter: ((rubElHizb - 1) % 4) + 1,
  };
}

export type RubEndKind = 'rub' | 'half' | 'threeQuarters' | 'hizb';

export function rubEndKind(rubElHizb: number): RubEndKind {
  const quarter = ((rubElHizb - 1) % 4) + 1;
  if (quarter === 1) {
    return 'rub';
  }
  if (quarter === 2) {
    return 'half';
  }
  if (quarter === 3) {
    return 'threeQuarters';
  }
  return 'hizb';
}

export function isLastOfRub(
  current: { rubElHizb: number },
  next: { rubElHizb: number } | null | undefined,
): boolean {
  return next == null || next.rubElHizb !== current.rubElHizb;
}

export type DivisionStart = { kind: 'juz' | 'hizb' | 'rub'; n: number };

export function divisionStart(
  previous: { juz: number; hizb: number; rubElHizb: number } | null | undefined,
  current: { juz: number; hizb: number; rubElHizb: number },
): DivisionStart | null {
  if (previous == null) {
    return null;
  }
  if (current.juz !== previous.juz) {
    return { kind: 'juz', n: current.juz };
  }
  if (current.hizb !== previous.hizb) {
    return { kind: 'hizb', n: current.hizb };
  }
  if (current.rubElHizb !== previous.rubElHizb) {
    // Counted over the whole mushaf (1..240), as juz (1..30) and hizb (1..60) are, not within its hizb (developer, 12 Dec 2026).
    return { kind: 'rub', n: current.rubElHizb };
  }
  return null;
}

const DIVISION_RANK = { juz: 3, hizb: 2, rub: 1 } as const;

/** Strongest division that starts on this page (juz > hizb > rub), including mid-page boundaries. */
export function divisionStartOnPage(
  verses: readonly { juz: number; hizb: number; rubElHizb: number }[],
  previousBeforePage: { juz: number; hizb: number; rubElHizb: number } | null | undefined,
): DivisionStart | null {
  let previous = previousBeforePage ?? null;
  let best: DivisionStart | null = null;
  for (const verse of verses) {
    const start = divisionStart(previous, verse);
    if (start !== null && (best === null || DIVISION_RANK[start.kind] > DIVISION_RANK[best.kind])) {
      best = start;
    }
    previous = verse;
  }
  return best;
}
