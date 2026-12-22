import type { ActivityRow } from '@/features/rewards/data/activity-repository';
import { METRIC_PREFIXES, METRICS } from '@/features/rewards/data/metrics';

export type DayTotals = {
  pages: number;
  ayahs: number;
  reading_minutes: number;
  listening_minutes: number;
  tasbih: number;
  azkar_sessions: number;
  hadith_read: number;
  duas_read: number;
};

/** A stored total as a non-negative whole number; anything missing or odd counts as 0. */
function wholeAtLeastZero(value: number | undefined): number {
  return value !== undefined && Number.isFinite(value) && value > 0 ? Math.floor(value) : 0;
}

/**
 * One day's totals for the report (ADR 0137), from the day's `activity_days` rows. Seconds become whole minutes by
 * flooring. Every `azkar_session:*` row adds to the Azkar sessions.
 */
export function dayTotals(rows: readonly ActivityRow[], date: string): DayTotals {
  const onDay = rows.filter((row) => row.date === date);
  const valueOf = (metric: string): number => wholeAtLeastZero(onDay.find((row) => row.metric === metric)?.value);

  const azkarSessions = onDay
    .filter((row) => row.metric.startsWith(METRIC_PREFIXES.azkarSession))
    .reduce((sum, row) => sum + wholeAtLeastZero(row.value), 0);

  return {
    pages: valueOf(METRICS.quranPages),
    ayahs: valueOf(METRICS.quranAyahs),
    reading_minutes: Math.floor(valueOf(METRICS.quranReadSeconds) / 60),
    listening_minutes: Math.floor(valueOf(METRICS.quranListenSeconds) / 60),
    tasbih: valueOf(METRICS.sibhaTaps),
    azkar_sessions: azkarSessions,
    hadith_read: valueOf(METRICS.hadithRead),
    duas_read: valueOf(METRICS.duaRead),
  };
}
