import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { formatNumber } from '@/core/i18n';
import { useLocale } from '@/core/i18n/useLocale';
import { useTheme } from '@/core/theme';
import { Card, Divider, UiText } from '@/shared/ui';

import type { WeekDay } from '../data/types';

import { StreakBadge } from './StreakBadge';
import { TodayPagesRing } from './TodayPagesRing';
import { WeekGoalRow } from './WeekGoalRow';

/**
 * The first card of the stats page (screens/frames/khatma-account/ReadingStats): today's ring and pages beside the
 * streak flame, a hairline, the week's goal marks, and a footnote with the longest streak and the goal days of the last 30.
 */
export function TodayStreakCard({
  todayPages,
  target,
  streak,
  weekDays,
  longest,
  goalDays30,
  testID = 'today-streak-card',
}: {
  todayPages: number;
  target: number;
  streak: number;
  weekDays: WeekDay[];
  longest: number;
  goalDays30: number;
  testID?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const locale = useLocale();
  const met = todayPages >= target;
  const remaining = Math.max(0, target - todayPages);
  const longestText = t('readingStats.longest', { count: longest, n: formatNumber(longest, locale) });
  const goalDaysText = t('readingStats.goalDays', { count: goalDays30, n: formatNumber(goalDays30, locale) });

  return (
    <Card padding={4} radius="hero" style={{ gap: theme.space[3] }} testID={testID}>
      <View style={{ alignItems: 'center', flexDirection: 'row', gap: theme.space[3] }}>
        <TodayPagesRing pages={todayPages} size={72} target={target} />
        <View style={{ flex: 1, gap: 2 }}>
          <UiText tone="muted" variant="caption">
            {t('readingStats.today')}
          </UiText>
          <UiText tone="ink" variant="displayMd" weight={700}>
            {t('readingStats.pages', { count: todayPages, n: formatNumber(todayPages, locale) })}
          </UiText>
          <UiText tone="muted" variant="caption">
            {met
              ? t('readingStats.goalMet')
              : t('readingStats.remaining', { count: remaining, n: formatNumber(remaining, locale) })}
          </UiText>
        </View>
        <StreakBadge days={streak} layout="stacked" />
      </View>
      <Divider />
      <View style={{ alignItems: 'baseline', flexDirection: 'row', justifyContent: 'space-between' }}>
        <UiText tone="ink" variant="subhead" weight={600}>
          {t('readingStats.thisWeek')}
        </UiText>
        <UiText tone="muted" variant="caption">
          {t('readingStats.goalPerDay', { count: target, n: formatNumber(target, locale) })}
        </UiText>
      </View>
      <WeekGoalRow days={weekDays} size="regular" target={target} />
      <UiText tone="muted" variant="label">
        {t('readingStats.footnote', { longest: longestText, goalDays: goalDaysText })}
      </UiText>
    </Card>
  );
}
