import type { MetricSeries } from './metric-series';

/**
 * Which comparison line to show. «higher» names the difference; «equal» says the same as before; «lower» names only the
 * earlier value, never a reproach. Null when there is no comparison.
 */
export type ComparisonWording =
  | { kind: 'higher'; count: number }
  | { kind: 'equal' }
  | { kind: 'lower'; count: number };

export function comparisonWording(comparison: MetricSeries['comparison']): ComparisonWording | null {
  if (comparison === null) {
    return null;
  }
  if (comparison.current > comparison.previous) {
    return { kind: 'higher', count: comparison.current - comparison.previous };
  }
  if (comparison.current === comparison.previous) {
    return { kind: 'equal' };
  }
  return { kind: 'lower', count: comparison.previous };
}
