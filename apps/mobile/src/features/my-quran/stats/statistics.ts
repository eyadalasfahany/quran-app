import { activityRange, localDateKey, type ActivityRow, type RewardsStore } from '@/features/rewards/data/activity-repository';
import { METRIC_PREFIXES, METRICS } from '@/features/rewards/data/metrics';
import { addDays } from '@/features/rewards/data/streak';

import { buckets, type Bucket } from './buckets';
import { comparison, type Comparison } from './comparison';
import { periodRange, previousRange, type DayRange, type Period } from './period';
import { countSeries, sumRange, trackedSeries, type RangeSum, type Series } from './series';

export type MetricStatistics = {
  /** The period total so far. Null for reading time when no reading second is recorded in the period. */
  total: number | null;
  buckets: Bucket[];
  comparison: Comparison | null;
};

export type WeekDay = { date: string; read: boolean; future: boolean };

export type Statistics = {
  period: Period;
  range: DayRange;
  today: { pages: number; readSeconds: number | null };
  /** The week's seven days, Saturday first, read or not. Empty for the other periods. */
  week: WeekDay[];
  pages: MetricStatistics;
  readSeconds: MetricStatistics;
  listenSeconds: MetricStatistics;
  tasbih: MetricStatistics;
  /** The four figures under the chart. */
  figures: { pages: number; ayahs: number; readSeconds: number | null; daysRead: number };
  /** The period totals below the chart. */
  totals: { listenSeconds: number; azkarSessions: number; tasbih: number; hadith: number; duas: number };
};

const AZKAR_PREFIX = METRIC_PREFIXES.azkarSession;
const EARLIEST_DATE = '0000-01-01';

/** One metric's values by day. */
function valuesOf(rows: readonly ActivityRow[], metric: string): Map<string, number> {
  const values = new Map<string, number>();
  for (const row of rows) {
    if (row.metric === metric) {
      values.set(row.date, row.value);
    }
  }
  return values;
}

/** The sum of every Azkar session metric by day. */
function azkarValuesOf(rows: readonly ActivityRow[]): Map<string, number> {
  const values = new Map<string, number>();
  for (const row of rows) {
    if (row.metric.startsWith(AZKAR_PREFIX)) {
      values.set(row.date, (values.get(row.date) ?? 0) + row.value);
    }
  }
  return values;
}

/** The seven days of the week, read or not, future days marked. */
function weekDays(range: DayRange, today: string, readingDays: ReadonlyMap<string, number>): WeekDay[] {
  const days: WeekDay[] = [];
  for (let date = range.start; date <= range.end; date = addDays(date, 1)) {
    const future = date > today;
    days.push({ date, read: !future && (readingDays.get(date) ?? 0) > 0, future });
  }
  return days;
}

function metricStatistics(
  period: Period,
  range: DayRange,
  today: string,
  series: Series,
): MetricStatistics {
  const sumOf = (r: DayRange): RangeSum => sumRange(series, r, today);
  return {
    total: sumOf(range).total,
    buckets: buckets(period, range, today, series.value),
    comparison: comparison(period, today, sumOf),
  };
}

/**
 * The statistics of one period, from one range query of `activity_days` grouped in memory. `now` decides today, the
 * period and the earlier period. Reading time before the first recorded reading second is unknown (null), never zero.
 */
export function buildStatistics(store: RewardsStore, period: Period, now: number): Statistics {
  const today = localDateKey(now);
  const currentStart = periodRange(period, today, null).start;
  const earlier = previousRange(period, today);
  const from = period === 'all' ? EARLIEST_DATE : earlier !== null && earlier.start < currentStart ? earlier.start : currentStart;
  const rows = activityRange(from, today, METRICS.quranReadSeconds, store);

  const firstRecorded = rows.reduce<string | null>((first, row) => (first === null || row.date < first ? row.date : first), null);
  const readSecondsValues = valuesOf(rows, METRICS.quranReadSeconds);
  const readSecondsFirst = [...readSecondsValues].filter(([, value]) => value > 0).map(([date]) => date).sort()[0] ?? null;
  const range = periodRange(period, today, firstRecorded);

  const pagesSeries = countSeries(valuesOf(rows, METRICS.quranPages));
  const ayahsValues = valuesOf(rows, METRICS.quranAyahs);
  const readingDays = valuesOf(rows, METRICS.readingDay);
  const readSecondsSeries = trackedSeries(readSecondsValues, readSecondsFirst);
  const listenSeries = countSeries(valuesOf(rows, METRICS.quranListenSeconds));
  const tasbihSeries = countSeries(valuesOf(rows, METRICS.sibhaTaps));
  const azkarValues = azkarValuesOf(rows);
  const hadithValues = valuesOf(rows, METRICS.hadithRead);
  const duaValues = valuesOf(rows, METRICS.duaRead);

  const totalOf = (values: ReadonlyMap<string, number>): number => sumRange(countSeries(values), range, today).total ?? 0;
  const daysRead = (): number => {
    let count = 0;
    const last = range.end < today ? range.end : today;
    for (let date = range.start; date <= last; date = addDays(date, 1)) {
      if ((readingDays.get(date) ?? 0) > 0) {
        count += 1;
      }
    }
    return count;
  };

  const readSeconds = metricStatistics(period, range, today, readSecondsSeries);
  const pages = metricStatistics(period, range, today, pagesSeries);
  const pagesTotal = pages.total ?? 0;
  const ayahs = totalOf(ayahsValues);

  return {
    period,
    range,
    today: { pages: pagesSeries.value(today) ?? 0, readSeconds: readSecondsSeries.value(today) },
    week: period === 'week' ? weekDays(range, today, readingDays) : [],
    pages,
    readSeconds,
    listenSeconds: metricStatistics(period, range, today, listenSeries),
    tasbih: metricStatistics(period, range, today, tasbihSeries),
    figures: { pages: pagesTotal, ayahs, readSeconds: readSeconds.total, daysRead: daysRead() },
    totals: {
      listenSeconds: totalOf(valuesOf(rows, METRICS.quranListenSeconds)),
      azkarSessions: totalOf(azkarValues),
      tasbih: totalOf(valuesOf(rows, METRICS.sibhaTaps)),
      hadith: totalOf(hadithValues),
      duas: totalOf(duaValues),
    },
  };
}
