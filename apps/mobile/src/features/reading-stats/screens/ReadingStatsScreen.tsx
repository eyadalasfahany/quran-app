import { type Href, router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useLocale } from '@/core/i18n';
import { ContentColumn } from '@/core/layout';
import { goBackOr, MENU_TAB } from '@/core/navigation/go-back';
import { useTheme } from '@/core/theme';
import { useLastReadVerseKey } from '@/features/reader/anchor/useLastReadVerseKey';
import { BackButton, Screen, UiText } from '@/shared/ui';

import { CountingNote } from '../components/CountingNote';
import { PeriodStatsCard } from '../components/PeriodStatsCard';
import { ReadingStatsEmpty } from '../components/ReadingStatsEmpty';
import { TodayStreakCard } from '../components/TodayStreakCard';
import { chartAccessibilityLabel, chartLabels } from '../data/chart-labels';
import type { Period } from '../data/types';
import { useReadingStats } from '../hooks/useReadingStats';

/**
 * The reading statistics (ADR 0116; screens/frames/khatma-account/ReadingStats). Composition only: the figures come from
 * `useReadingStats`, the chart labels from `chart-labels`. Before any page is read, the empty state with «تابع القراءة».
 */
export function ReadingStatsScreen({ testID = 'screen-reading-stats' }: { testID?: string }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const locale = useLocale();
  const insets = useSafeAreaInsets();
  const lastReadVerseKey = useLastReadVerseKey();
  const stats = useReadingStats();
  const [period, setPeriod] = useState<Period>('week');

  const summary = stats.summary(period);
  // The goal line is drawn only on the day-based charts (ADR 0116 §7).
  const goal = period === 'week' || period === 'month' ? stats.target : undefined;

  return (
    <Screen testID={testID} topInset={false}>
      <ContentColumn gutter={theme.space[4]} testID="reading-stats-column">
        <ScrollView
          contentContainerStyle={{
            gap: theme.space[4],
            paddingBottom: insets.bottom + theme.space[6],
            paddingTop: insets.top + theme.space[4],
          }}
          showsVerticalScrollIndicator={false}
          style={{ flex: 1 }}
          testID="reading-stats-scroll"
        >
          <View style={{ alignItems: 'center', flexDirection: 'row', gap: theme.space[2] }}>
            <BackButton onPress={() => goBackOr(MENU_TAB)} testID="reading-stats-back" />
            <UiText accessibilityRole="header" style={{ flex: 1, fontSize: 26, lineHeight: 36 }} variant="displayMd">
              {t('readingStats.title')}
            </UiText>
          </View>

          {stats.hasData ? (
            <>
              <TodayStreakCard
                goalDays30={stats.goalDays30}
                longest={stats.longest}
                streak={stats.streak}
                target={stats.target}
                todayPages={stats.todayPages}
                weekDays={stats.weekDays}
              />
              <PeriodStatsCard
                chartLabel={chartAccessibilityLabel(summary, goal, t, locale)}
                goal={goal}
                labels={chartLabels(summary, t, locale)}
                onPeriodChange={setPeriod}
                period={period}
                summary={summary}
              />
              <CountingNote />
            </>
          ) : (
            <>
              <ReadingStatsEmpty
                onContinue={() => router.push(`/read/${lastReadVerseKey}?place=1` as Href)}
                target={stats.target}
              />
              <CountingNote />
            </>
          )}
        </ScrollView>
      </ContentColumn>
    </Screen>
  );
}
