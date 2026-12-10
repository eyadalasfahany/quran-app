// `rub_el_hizb` is the global quarter, 1..240. A hizb holds four quarters.
export function hizbPlace(rubElHizb: number): { hizb: number; quarter: number } {
  return {
    hizb: Math.ceil(rubElHizb / 4),
    quarter: ((rubElHizb - 1) % 4) + 1,
  };
}
