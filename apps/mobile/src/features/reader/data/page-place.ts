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
