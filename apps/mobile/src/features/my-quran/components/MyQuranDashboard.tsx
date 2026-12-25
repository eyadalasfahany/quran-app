import { useState } from 'react';
import { View } from 'react-native';

import { WIDE_COLUMN_MAX_WIDTH } from '@/core/layout/ContentColumn';
import { useTheme } from '@/core/theme';
import { ContinueReadingSection } from '@/features/home/components/ContinueReadingSection';
import { useHomeWird } from '@/features/home/hooks/useHomeWird';
import { useRewards, useStreaks } from '@/features/rewards/state/rewards-store';
import { KnowledgeLevelCard } from '@/features/quiz/components/KnowledgeLevelCard';
import { useQuizReady } from '@/features/quiz/data/hooks/useQuizReady';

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
  /** «اختبر نفسك»: the quiz home. */
  onOpenQuiz: () => void;
  testID?: string;
};

/**
 * «لوحتي» (frame «MyQuranV3»): «تابع القراءة» first, the knowledge level (once the quiz is installed), today and the week with the reading streak, the badges and
 * khatma tiles, the period's chart, and the rest of the app. One scrolling column on every window (no two columns on an iPad), centred and capped at WIDE_COLUMN_MAX_WIDTH.
 */
export function MyQuranDashboard({
  onOpenStreak,
  onOpenRewards,
  onOpenKhatma,
  onOpenMushaf,
  onOpenActivity,
  onOpenQuiz,
  testID = 'my-quran-dashboard',
}: MyQuranDashboardProps) {
  const theme = useTheme();
  const [period, setPeriod] = useState<Period>('week');
  const [metric, setMetric] = useState<StatMetric>('pages');
  // The Today card always shows this week, whatever period the chart shows.
  const week = useStatistics('week');
  const current = useStatistics(period);
  const daysInLast30 = useReadingDays(30);
  const streaks = useStreaks();
  const rewards = useRewards();
  const wird = useHomeWird();
  const quizReady = useQuizReady();

  // Today is the week's last day that is not in the future (no clock read during render).
  const today = week?.week.filter((day) => !day.future).at(-1)?.date ?? '';
  return (
    <View
      style={{ alignSelf: 'center', gap: theme.space[3], maxWidth: WIDE_COLUMN_MAX_WIDTH, width: '100%' }}
      testID={testID}
    >
      <ContinueReadingSection />
      {quizReady ? <KnowledgeLevelCard onStart={onOpenQuiz} testID="dashboard-quiz" variant="dashboard" /> : null}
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
    </View>
  );
}
