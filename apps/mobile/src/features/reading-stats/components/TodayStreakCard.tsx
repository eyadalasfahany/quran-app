import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { formatNumber } from '@/core/i18n';
import { useLocale } from '@/core/i18n/useLocale';
import { useTheme } from '@/core/theme';
import { UiText, V2Card } from '@/shared/ui';

import type { WeekDay } from '../data/types';

import { StreakBadge } from './StreakBadge';
import { TodayPagesRing } from './TodayPagesRing';
import { WeekGoalRow } from './WeekGoalRow';

/**
 * The first card of the stats page (screens/frames/redesign-v2/ReadingStatsV2): a gold V2Card with today's ring and pages
 * beside the streak, a hairline, the week's goal marks, and a footnote with the longest streak and the goal days of the
 * last 30.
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
  const { colors } = theme;
  const locale = useLocale();
  const met = todayPages >= target;
  const remaining = Math.max(0, target - todayPages);
  const longestText = t('readingStats.longest', { count: longest, n: formatNumber(longest, locale) });
  const goalDaysText = t('readingStats.goalDays', { count: goalDays30, n: formatNumber(goalDays30, locale) });

  return (
    <V2Card style={{ gap: theme.space[3], paddingHorizontal: 18, paddingVertical: 16 }} testID={testID} variant="gold">
      <View style={{ alignItems: 'center', flexDirection: 'row', gap: theme.space[4] }}>
        <TodayPagesRing pages={todayPages} size={76} target={target} />
        <View style={{ flex: 1, gap: 2, minWidth: 0 }}>
          <UiText style={{ color: colors.gold }} variant="label" weight={500}>
            {t('readingStats.today')}
          </UiText>
          <UiText tone="ink" variant="displaySm" style={{ fontSize: 26, lineHeight: 32 }}>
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
      <View style={{ backgroundColor: colors.cardStroke, height: theme.stroke.hairline }} />
      <View style={{ alignItems: 'baseline', flexDirection: 'row', justifyContent: 'space-between' }}>
        <UiText tone="ink" variant="subhead" weight={600}>
          {t('readingStats.thisWeek')}
        </UiText>
        <UiText tone="muted" variant="caption">
          {t('readingStats.goalPerDay', { count: target, n: formatNumber(target, locale) })}
        </UiText>
      </View>
      <WeekGoalRow days={weekDays} size="regular" target={target} />
      <UiText tone="muted" variant="caption">
        {t('readingStats.footnote', { longest: longestText, goalDays: goalDaysText })}
      </UiText>
    </V2Card>
  );
}
