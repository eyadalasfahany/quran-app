import {
  activityRange,
  datesWithMetric,
  listEarnedBadges,
  type RewardsStore,
} from '@/features/rewards/data/activity-repository';
import type { BadgeDef } from '@/features/rewards/data/catalog-types';
import { METRICS } from '@/features/rewards/data/metrics';
import type { PauseRange } from '@/features/rewards/data/streak';

import type { ReportBody } from './canonical';
import { badgesEarnedOn } from './day-badges';
import { streakBandAt } from './day-streak';
import { dayTotals } from './day-totals';
import { isFirstOfMonth, isFirstOfWeek } from './week-month';

export type BuildReportInput = {
  store: RewardsStore;
  /** The finished local day to report, 'YYYY-MM-DD'. */
  date: string;
  /** The previous day reported (sent or settled), or null when none. */
  previousDate: string | null;
  platform: 'ios' | 'android';
  catalog: readonly BadgeDef[];
  pauses: readonly PauseRange[];
};

/**
 * The body of one day's report, built from user.db only (ADR 0137). Pure apart from the reads: the catalog and the pauses
 * are passed in, and no proof or pass is set here.
 */
export function buildReportBody(input: BuildReportInput): ReportBody {
  const { store, date, previousDate, platform, catalog, pauses } = input;

  // The empty alsoMetric adds no rows: only the day's rows are read.
  const totals = dayTotals(activityRange(date, date, '', store), date);
  const badges = badgesEarnedOn(date, listEarnedBadges(store), catalog);
  const streakBand = streakBandAt(date, datesWithMetric(METRICS.readingDay, store), pauses);

  return {
    date,
    platform,
    ...totals,
    badges: badges.tiers,
    streak_band: streakBand,
    first_of_week: isFirstOfWeek(date, previousDate),
    first_of_month: isFirstOfMonth(date, previousDate),
    badge_ids: badges.ids,
  };
}
