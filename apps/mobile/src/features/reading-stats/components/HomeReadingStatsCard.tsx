import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { formatNumber } from '@/core/i18n';
import { useLocale } from '@/core/i18n/useLocale';
import { useTheme } from '@/core/theme';
import { Icon, type IconName, UiText } from '@/shared/ui';

import type { WeekDay } from '../data/types';

import { StreakBadge } from './StreakBadge';
import { WeekGoalRow } from './WeekGoalRow';

const PLUS: IconName = { ios: 'plus', android: 'add' };

/**
 * The «قراءتك» summary on Home (screens/frames/home/HomeReadingStats; ADR 0118 §8): a section header with «كل الإحصائيات»,
 * then one card with the streak, today's pages of the goal and this week's pages, and the week's marks. The stats
 * area opens the stats page, and its children are hidden from screen readers behind one summary label. Below it, the
 * «سجّل قراءتك» button opens the log sheet (ADR 0118, amended); it is not inside the stats area.
 */
export function HomeReadingStatsCard({
  streak,
  todayPages,
  target,
  weekPages,
  weekDays,
  onOpen,
  onLog,
  testID = 'home-reading-stats',
}: {
  streak: number;
  todayPages: number;
  target: number;
  weekPages: number;
  weekDays: WeekDay[];
  onOpen: () => void;
  onLog: () => void;
  testID?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const locale = useLocale();
  const streakText = `${formatNumber(streak, locale)} ${t('readingStats.streak.days', { count: streak })}`;
  const label = t('readingStats.home.label', {
    streak: streakText,
    today: formatNumber(todayPages, locale),
    target: formatNumber(target, locale),
    week: formatNumber(weekPages, locale),
  });

  return (
    <View style={{ gap: theme.space[2] }} testID={testID}>
      <View style={{ alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' }}>
        <UiText accessibilityRole="header" tone="muted" variant="headline">
          {t('readingStats.home.heading')}
        </UiText>
        <Pressable
          accessibilityLabel={t('readingStats.home.all')}
          accessibilityRole="button"
          onPress={onOpen}
          style={{
            flexShrink: 0,
            justifyContent: 'center',
            minHeight: theme.size.touchTarget,
            minWidth: theme.size.touchTarget,
          }}
          testID={`${testID}-all`}
        >
          <UiText numberOfLines={1} tone="brand" variant="subhead" weight={600}>
            {t('readingStats.home.all')}
          </UiText>
        </Pressable>
      </View>
      <View
        style={{
          backgroundColor: theme.colors.surfaceRaised,
          borderColor: theme.colors.line,
          borderRadius: theme.radius.lg,
          borderWidth: theme.stroke.hairline,
          gap: theme.space[3],
          paddingHorizontal: theme.space[4],
          paddingVertical: 14,
        }}
        testID={`${testID}-surface`}
      >
        <Pressable
          accessibilityLabel={label}
          accessibilityRole="button"
          onPress={onOpen}
          style={{ gap: theme.space[3] }}
          testID={`${testID}-card`}
        >
          <View
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            style={{ gap: theme.space[3] }}
          >
            <View style={{ flexDirection: 'row' }}>
              <View style={{ alignItems: 'center', flex: 1 }}>
                <StreakBadge days={streak} layout="inline" />
              </View>
              <View
                style={{
                  alignItems: 'center',
                  borderColor: theme.colors.line,
                  borderStartWidth: theme.stroke.hairline,
                  flex: 1,
                  gap: 2,
                }}
              >
                <UiText tone="ink" variant="headline" weight={700}>
                  {formatNumber(todayPages, locale)}{' '}
                  <UiText tone="muted" variant="caption">
                    {t('readingStats.ring.of', { target: formatNumber(target, locale) })}
                  </UiText>
                </UiText>
                <UiText tone="muted" variant="label">
                  {t('readingStats.home.todayLabel')}
                </UiText>
              </View>
              <View
                style={{
                  alignItems: 'center',
                  borderColor: theme.colors.line,
                  borderStartWidth: theme.stroke.hairline,
                  flex: 1,
                  gap: 2,
                }}
              >
                <UiText tone="ink" variant="headline" weight={700}>
                  {formatNumber(weekPages, locale)}
                </UiText>
                <UiText tone="muted" variant="label">
                  {t('readingStats.home.weekLabel')}
                </UiText>
              </View>
            </View>
            <WeekGoalRow days={weekDays} hidden size="small" target={target} />
          </View>
        </Pressable>
        <Pressable
          accessibilityLabel={t('readingLog.title')}
          accessibilityRole="button"
          onPress={onLog}
          style={({ pressed }) => ({
            alignItems: 'center',
            backgroundColor: pressed ? theme.colors.glassSelected : theme.colors.fillSecondary,
            borderRadius: 22,
            flexDirection: 'row',
            gap: theme.space[2],
            justifyContent: 'center',
            minHeight: theme.size.touchTarget,
          })}
          testID={`${testID}-log`}
        >
          <Icon color={theme.colors.brand} name={PLUS} size={18} />
          <UiText tone="brand" variant="subhead" weight={600}>
            {t('readingLog.title')}
          </UiText>
        </Pressable>
      </View>
    </View>
  );
}
