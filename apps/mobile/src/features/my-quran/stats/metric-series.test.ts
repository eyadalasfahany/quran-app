import type { Bucket } from './buckets';
import { metricSeries, STAT_METRICS } from './metric-series';
import type { MetricStatistics, Statistics } from './statistics';

function bucket(key: string, value: number | null): Bucket {
  return { key, start: key, end: key, value, future: false };
}

function metric(total: number | null, buckets: Bucket[], comparison: MetricStatistics['comparison']): MetricStatistics {
  return { total, buckets, comparison };
}

/** Only the fields the series reads. */
function stats(overrides: Partial<Statistics>): Statistics {
  const empty = metric(0, [], null);
  return {
    period: 'week',
    range: { start: '2026-03-29', end: '2026-04-04' },
    today: { pages: 0, readSeconds: null },
    week: [],
    pages: empty,
    readSeconds: metric(null, [], null),
    listenSeconds: empty,
    tasbih: empty,
    figures: { pages: 0, ayahs: 0, readSeconds: null, daysRead: 0 },
    totals: { listenSeconds: 0, azkarSessions: 0, tasbih: 0, hadith: 0, duas: 0 },
    ...overrides,
  };
}

describe('metricSeries', () => {
  it('lists the four metrics in chip order', () => {
    expect(STAT_METRICS).toEqual(['pages', 'readTime', 'listening', 'tasbih']);
  });

  it('keeps pages as whole units', () => {
    const series = metricSeries(
      stats({ pages: metric(9, [bucket('2026-03-29', 4), bucket('2026-03-30', null)], { current: 9, previous: 3 }) }),
      'pages',
    );
    expect(series.unit).toBe('pages');
    expect(series.total).toBe(9);
    expect(series.buckets.map((item) => item.value)).toEqual([4, null]);
    expect(series.comparison).toEqual({ current: 9, previous: 3 });
  });

  it('shows reading time in minutes, rounded, and keeps an unknown total null', () => {
    const known = metricSeries(
      stats({ readSeconds: metric(1700, [bucket('2026-03-29', 600)], { current: 1700, previous: 90 }) }),
      'readTime',
    );
    expect(known.unit).toBe('minutes');
    expect(known.total).toBe(28);
    expect(known.buckets[0]?.value).toBe(10);
    expect(known.comparison).toEqual({ current: 28, previous: 2 });

    const unknown = metricSeries(stats({ readSeconds: metric(null, [bucket('2026-03-29', null)], null) }), 'readTime');
    expect(unknown.total).toBeNull();
    expect(unknown.buckets[0]?.value).toBeNull();
  });

  it('reads listening in minutes and tasbih in taps', () => {
    const listening = metricSeries(stats({ listenSeconds: metric(180, [], null) }), 'listening');
    expect(listening.total).toBe(3);
    expect(listening.unit).toBe('minutes');

    const tasbih = metricSeries(stats({ tasbih: metric(1240, [], null) }), 'tasbih');
    expect(tasbih.total).toBe(1240);
    expect(tasbih.unit).toBe('taps');
  });

  it('keeps a zero total as zero', () => {
    expect(metricSeries(stats({}), 'pages').total).toBe(0);
  });
});
