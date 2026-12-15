import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { formatNumber } from '@/core/i18n';
import { useLocale } from '@/core/i18n/useLocale';
import { useTheme } from '@/core/theme';
import { Icon, type IconName, UiText, V2Card } from '@/shared/ui';

import type { WeekDay } from '../data/types';

import { StreakBadge } from './StreakBadge';
import { WeekGoalRow } from './WeekGoalRow';

const PLUS: IconName = { ios: 'plus', android: 'add' };

/**
 * The «قراءتك» card on Home (screens/frames/redesign-v2/HomeV2ReadingStats; ADR 0118 §8): a V2Card with the Amiri heading
 * and a gold «كل الإحصائيات» link, then the streak, today's pages of the goal and this week's pages, and the week's gold
 * marks. The stats area opens the stats page, and its children are hidden from screen readers behind one summary label.
 * Below it, the full-width «سجّل قراءتك» pill opens the log sheet (ADR 0118, amended); it is not inside the stats area.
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
  const { colors } = theme;
  const locale = useLocale();
  const streakText = `${formatNumber(streak, locale)} ${t('readingStats.streak.days', { count: streak })}`;
  const label = t('readingStats.home.label', {
    streak: streakText,
    today: formatNumber(todayPages, locale),
    target: formatNumber(target, locale),
    week: formatNumber(weekPages, locale),
  });
  const divider = { borderColor: colors.cardStroke, borderStartWidth: theme.stroke.hairline };

  return (
    <V2Card style={{ gap: theme.space[3], paddingHorizontal: 18, paddingVertical: 16 }} testID={testID}>
      <View style={{ alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' }}>
        <UiText accessibilityRole="header" style={{ fontSize: 20, lineHeight: 28 }} variant="displaySm">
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
          <UiText numberOfLines={1} style={{ color: colors.gold }} variant="caption" weight={500}>
            {t('readingStats.home.all')}
          </UiText>
        </Pressable>
      </View>
      <Pressable
        accessibilityLabel={label}
        accessibilityRole="button"
        onPress={onOpen}
        style={{ gap: theme.space[3] }}
        testID={`${testID}-card`}
      >
        <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ gap: theme.space[3] }}>
          <View style={{ flexDirection: 'row' }}>
            <View style={{ alignItems: 'center', flex: 1 }}>
              <StreakBadge days={streak} layout="inline" />
            </View>
            <View style={{ alignItems: 'center', flex: 1, gap: 2, ...divider }}>
              <UiText tone="ink" variant="headline" weight={700} style={{ fontSize: 20, lineHeight: 26 }}>
                {formatNumber(todayPages, locale)}{' '}
                <UiText tone="muted" variant="caption" weight={500}>
                  {t('readingStats.ring.of', { target: formatNumber(target, locale) })}
                </UiText>
              </UiText>
              <UiText tone="muted" variant="label" style={{ fontSize: 11, lineHeight: 14 }}>
                {t('readingStats.home.todayLabel')}
              </UiText>
            </View>
            <View style={{ alignItems: 'center', flex: 1, gap: 2, ...divider }}>
              <UiText tone="ink" variant="headline" weight={700} style={{ fontSize: 20, lineHeight: 26 }}>
                {formatNumber(weekPages, locale)}
              </UiText>
              <UiText tone="muted" variant="label" style={{ fontSize: 11, lineHeight: 14 }}>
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
          backgroundColor: colors.tileGold,
          borderRadius: theme.radius.pill,
          flexDirection: 'row',
          gap: theme.space[2],
          justifyContent: 'center',
          minHeight: 44,
          opacity: pressed ? theme.opacity.pressed : 1,
        })}
        testID={`${testID}-log`}
      >
        <Icon color={colors.tileGoldInk} name={PLUS} size={18} />
        <UiText style={{ color: colors.tileGoldInk }} variant="subhead" weight={600}>
          {t('readingLog.title')}
        </UiText>
      </Pressable>
    </V2Card>
  );
}
