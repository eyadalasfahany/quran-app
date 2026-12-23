/** The plot's height: the frame's bars rise from a baseline 132 pt down, with the top grid line 8 pt below the top. */
export const PLOT_HEIGHT = 124;
export const BAR_MAX_WIDTH = 22;
/** The space between two bars in a dense chart (2 pt). */
export const BAR_GAP = 2;
export const BAR_RADIUS = 4;

/**
 * The value the axis tops out at: the largest known value, rounded up to a whole number and never below 2, so the three
 * axis labels (top, half, zero) are always distinct whole numbers.
 */
export function axisTop(values: readonly (number | null)[]): number {
  let max = 0;
  for (const value of values) {
    if (value !== null && value > max) {
      max = value;
    }
  }
  return Math.max(2, Math.ceil(max));
}

/** The three axis values, top to bottom: the top, half of it rounded down, and zero. Always distinct for a top of 2 or more. */
export function axisValues(top: number): [number, number, number] {
  return [top, Math.floor(top / 2), 0];
}

/** The axis's width: the frame's 26 pt, or wider for the longest label (about 7 pt a digit at 11 pt). */
export function axisWidth(longestLabel: number): number {
  return Math.max(26, Math.ceil(longestLabel * 7) + 8);
}

/** A bar's height. Unknown (null) and zero draw nothing. Any positive value draws at least 1 pt. */
export function barHeight(value: number | null, top: number): number {
  if (value === null || value <= 0) {
    return 0;
  }
  return Math.max(1, Math.min(PLOT_HEIGHT, (value / top) * PLOT_HEIGHT));
}

/** A bar's width in its slot: 22 pt at most, with a 2 pt gap, and never under 2 pt. */
export function barWidth(slotWidth: number): number {
  return Math.max(2, Math.min(BAR_MAX_WIDTH, slotWidth - BAR_GAP));
}

/**
 * The bar nearest a touch at `x` (from the chart's left edge). Bars run from the start edge: in Arabic (`rtl`) the first
 * bar is on the right, so the leftmost slot is the last bar.
 */
export function indexAt(x: number, width: number, count: number, rtl: boolean): number {
  if (count <= 0 || width <= 0) {
    return 0;
  }
  const slot = width / count;
  const fromLeft = Math.min(count - 1, Math.max(0, Math.floor(x / slot)));
  return rtl ? count - 1 - fromLeft : fromLeft;
}
