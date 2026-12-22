import { useState } from 'react';
import { useWindowDimensions, View } from 'react-native';

import { CONTENT_COLUMN_MAX_WIDTH } from '@/core/layout/ContentColumn';
import { useWindowClass } from '@/core/layout/useWindowClass';
import { useTheme } from '@/core/theme';
import { useHomeWird } from '@/features/home/hooks/useHomeWird';
import { useRewards, useStreaks } from '@/features/rewards/state/rewards-store';

import { useReadingDays, useStatistics } from '../hooks/useStatistics';
import type { StatMetric } from '../stats/metric-series';
import type { Period } from '../stats/period';

import { DashboardTiles } from './DashboardTiles';
import { OtherActivityList, type OtherActivityKey } from './OtherActivityList';
import { PeriodPicker } from './PeriodPicker';
import { StatisticsCard } from './StatisticsCard';
import { TodayCard } from './TodayCard';

export type MyQuranDashboardProps = {
  onOpenStreak: () => void;
  onOpenRewards: () => void;
  onOpenKhatma: () => void;
  onOpenMushaf: () => void;
  onOpenActivity: (key: OtherActivityKey) => void;
  testID?: string;
};

/**
 * «لوحتي»: today and the week with the reading streak, the badges and khatma tiles, the period's chart, and the rest of the
 * app. Wide windows put today and the tiles in the start column and the chart and list in the end column.
 */
export function MyQuranDashboard({
  onOpenStreak,
  onOpenRewards,
  onOpenKhatma,
  onOpenMushaf,
  onOpenActivity,
  testID = 'my-quran-dashboard',
}: MyQuranDashboardProps) {
  const theme = useTheme();
  const windowClass = useWindowClass();
  const { width } = useWindowDimensions();
  const [period, setPeriod] = useState<Period>('week');
  const [metric, setMetric] = useState<StatMetric>('pages');
  // The Today card always shows this week, whatever period the chart shows.
  const week = useStatistics('week');
  const current = useStatistics(period);
  const daysInLast30 = useReadingDays(30);
  const streaks = useStreaks();
  const rewards = useRewards();
  const wird = useHomeWird();

  // Today is the week's last day that is not in the future (no clock read during render).
  const today = week?.week.filter((day) => !day.future).at(-1)?.date ?? '';
  const startColumn = (
    <>
      {week !== null ? (
        <TodayCard
          daysInLast30={daysInLast30}
          longestStreak={streaks?.reading.longest ?? 0}
          onOpenStreak={onOpenStreak}
          pagesToday={week.today.pages}
          readSeconds={week.today.readSeconds}
          streakDays={streaks?.reading.current ?? 0}
          today={today}
          week={week.week}
        />
      ) : null}
      <DashboardTiles
        badgesEarned={rewards?.earnedCount ?? 0}
        badgesTotal={rewards?.total ?? 0}
        khatma={wird ? { day: wird.dayIndex, total: wird.durationDays } : null}
        onOpenBadges={onOpenRewards}
        onOpenKhatma={onOpenKhatma}
      />
    </>
  );
  const endColumn = (
    <>
      <PeriodPicker onChange={setPeriod} value={period} />
      {current !== null ? (
        <StatisticsCard
          metric={metric}
          onMetricChange={setMetric}
          onOpenMushaf={onOpenMushaf}
          stats={current}
        />
      ) : null}
      {current !== null ? <OtherActivityList onOpen={onOpenActivity} totals={current.totals} /> : null}
    </>
  );

  // Two columns need the whole reading column: in a narrower iPad split the tiles and the chart would be cramped.
  const wide = windowClass !== 'compact' && width >= CONTENT_COLUMN_MAX_WIDTH;
  if (!wide) {
    return (
      <View style={{ gap: theme.space[3] }} testID={testID}>
        {startColumn}
        {endColumn}
      </View>
    );
  }
  return (
    <View
      style={{ alignSelf: 'center', flexDirection: 'row', gap: theme.space[3], maxWidth: CONTENT_COLUMN_MAX_WIDTH, width: '100%' }}
      testID={testID}
    >
      <View style={{ flex: 1, gap: theme.space[3] }}>{startColumn}</View>
      <View style={{ flex: 1, gap: theme.space[3] }}>{endColumn}</View>
    </View>
  );
}
