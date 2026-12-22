import type { Bucket } from './buckets';
import type { MetricStatistics, Statistics } from './statistics';

/** The four metrics the chart can show (the chips under the period picker). */
export type StatMetric = 'pages' | 'readTime' | 'listening' | 'tasbih';

export const STAT_METRICS: readonly StatMetric[] = ['pages', 'readTime', 'listening', 'tasbih'];

/** The unit a metric is counted in. Seconds are shown as minutes. */
export type ChartUnit = 'pages' | 'minutes' | 'taps';

/** One metric ready for the chart: values in the display unit, the total, and the comparison in the same unit. */
export type MetricSeries = {
  unit: ChartUnit;
  buckets: Bucket[];
  /** Null when the period has no known reading time. Never zero for an unknown total. */
  total: number | null;
  /** Null when there is nothing to compare with. Values are whole units. */
  comparison: { current: number; previous: number } | null;
};

const SECONDS_PER_MINUTE = 60;

function seriesOf(source: MetricStatistics, unit: ChartUnit, divisor: number): MetricSeries {
  const convert = (value: number): number => (divisor === 1 ? value : Math.round(value / divisor));
  return {
    unit,
    buckets: source.buckets.map((bucket) => ({
      ...bucket,
      value: bucket.value === null ? null : bucket.value / divisor,
    })),
    total: source.total === null ? null : convert(source.total),
    comparison:
      source.comparison === null
        ? null
        : { current: convert(source.comparison.current), previous: convert(source.comparison.previous) },
  };
}

/** The chart's series for one metric of a period's statistics. */
export function metricSeries(stats: Statistics, metric: StatMetric): MetricSeries {
  switch (metric) {
    case 'pages':
      return seriesOf(stats.pages, 'pages', 1);
    case 'readTime':
      return seriesOf(stats.readSeconds, 'minutes', SECONDS_PER_MINUTE);
    case 'listening':
      return seriesOf(stats.listenSeconds, 'minutes', SECONDS_PER_MINUTE);
    case 'tasbih':
      return seriesOf(stats.tasbih, 'taps', 1);
  }
}
