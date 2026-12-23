import { Pressable, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import Svg, { Circle, Polygon } from 'react-native-svg';

import { formatNumber, useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { Icon, UiText, V2Card, V2Ring } from '@/shared/ui';
import type { WeekDay } from '../stats/statistics';

import { WeekCircles } from './WeekCircles';

const CHECK = { ios: 'checkmark', android: 'check' } as const;
const RING_SIZE = 76;
const RING_STROKE = 7;

export type TodayCardProps = {
  /** Pages read today (0 when none). */
  pagesToday: number;
  /** Reading time today in seconds, or null when none is recorded yet (shown as a dash, never zero). */
  readSeconds: number | null;
  /** This week's seven days, Saturday first. */
  week: readonly WeekDay[];
  /** The local day 'YYYY-MM-DD'. */
  today: string;
  streakDays: number;
  longestStreak: number;
  /** Reading days in the last 30, or null while unknown. */
  daysInLast30: number | null;
  onOpenStreak: () => void;
  testID?: string;
};

/**
 * «اليوم» (the frame's gold card): the ring for today, the pages and reading minutes, the reading streak as a link to
 * the streak screen, the seven circles of this week, and the longest streak with the days read in the last 30.
 */
export function TodayCard({
  pagesToday,
  readSeconds,
  week,
  today,
  streakDays,
  longestStreak,
  daysInLast30,
  onOpenStreak,
  testID = 'today-card',
}: TodayCardProps) {
  const { t } = useTranslation();
  const locale = useLocale();
  const theme = useTheme();
  const { colors } = theme;
  const done = pagesToday > 0;
  const weekReadDays = week.filter((day) => day.read).length;
  const minutes = readSeconds === null ? null : Math.round(readSeconds / 60);
  // Unknown reading time is a dash, spoken as «لم يُسجَّل بعد», never a zero.
  const minutesText =
    minutes === null
      ? '—'
      : t('myQuran.dashboard.today.inMinutes', {
          value: t('myQuran.dashboard.quantityGenitive.minutes', { count: minutes, formatted: formatNumber(minutes, locale) }),
        });
  // The streak link is one spoken unit, so a screen reader says the number and what it counts.
  const streakFormatted = formatNumber(streakDays, locale);
  const streakUnit = t('myQuran.dashboard.today.streakUnit', { count: streakDays });

  return (
    <V2Card
      testID={testID}
      variant="gold"
      style={{ gap: theme.space[3] + 2, paddingHorizontal: 18, paddingVertical: 16 }}
    >
      <View style={{ alignItems: 'center', flexDirection: 'row', gap: theme.space[3] + 2 }}>
        <View
          accessible
          accessibilityLabel={done ? t('myQuran.dashboard.today.ringDone') : t('myQuran.dashboard.today.ringNotYet')}
          accessibilityRole="image"
          testID={`${testID}-ring`}
        >
          <V2Ring fill={colors.goldBright} progress={done ? 1 : 0} size={RING_SIZE} stroke={RING_STROKE} track={colors.cardStroke}>
            {done ? <Icon color={colors.brand} name={CHECK} size={26} /> : null}
          </V2Ring>
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <UiText style={{ color: colors.gold, fontSize: 12, lineHeight: 16 }} variant="label" weight={500}>
            {t('myQuran.dashboard.today.eyebrow')}
          </UiText>
          <UiText style={{ fontSize: 28, lineHeight: 49 }} variant="displayMd">
            {t('myQuran.dashboard.quantity.pages', { count: pagesToday, formatted: formatNumber(pagesToday, locale) })}
          </UiText>
          <UiText
            accessibilityLabel={minutes === null ? t('myQuran.dashboard.today.unknownTime') : undefined}
            tone="muted"
            variant="caption"
          >
            {minutesText}
          </UiText>
        </View>
        <Pressable
          accessibilityLabel={t('myQuran.dashboard.today.streakLabel', { formatted: streakFormatted, unit: streakUnit })}
          accessibilityRole="link"
          onPress={onOpenStreak}
          style={{ alignItems: 'center', gap: 1, minHeight: theme.size.touchTarget, minWidth: theme.size.touchTarget, justifyContent: 'center' }}
          testID={`${testID}-streak`}
        >
          <Svg height={18} viewBox="0 0 100 100" width={18}>
            <Polygon fill={colors.goldBright} points="50,4 63,37 96,50 63,63 50,96 37,63 4,50 37,37" />
            <Circle cx={50} cy={50} fill={colors.surfaceRaised} r={14} />
          </Svg>
          <UiText style={{ fontSize: 24, lineHeight: 32 }} variant="displayMd">
            {streakFormatted}
          </UiText>
          <UiText tone="muted" variant="label">
            {streakUnit}
          </UiText>
        </Pressable>
      </View>
      <View style={{ borderTopColor: colors.cardStroke, borderTopWidth: 1, gap: 10, paddingTop: 12 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <UiText tone="muted" variant="caption">
            {t('myQuran.dashboard.today.weekLabel')}
          </UiText>
          <UiText style={{ fontSize: 13, lineHeight: 18 }} variant="caption" weight={600}>
            {t('myQuran.dashboard.today.weekRead', { count: weekReadDays, formatted: formatNumber(weekReadDays, locale) })}
          </UiText>
        </View>
        <WeekCircles days={week} today={today} testID={`${testID}-week`} />
      </View>
      <UiText tone="muted" style={{ fontSize: 12, lineHeight: 16 }} variant="label">
        {[
          t('myQuran.dashboard.today.longest', { count: longestStreak, formatted: formatNumber(longestStreak, locale) }),
          daysInLast30 === null
            ? null
            : t('myQuran.dashboard.today.lastThirty', {
                count: daysInLast30,
                formatted: formatNumber(daysInLast30, locale),
                window: formatNumber(30, locale),
              }),
        ]
          .filter((part): part is string => part !== null)
          .join(' · ')}
      </UiText>
    </V2Card>
  );
}
