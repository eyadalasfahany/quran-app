import { View } from 'react-native';
import { SvgXml } from 'react-native-svg';

import { useTheme } from '@/core/theme';
import { Icon, type IconName } from '@/shared/ui/Icon';
import { UiText } from '@/shared/ui/UiText';
import { V2Card } from '@/shared/ui/V2Card';

import { streakStarXml } from '../art/streak-glyph';
import type { DayState } from '../data/streak';
import type { StatusIcon } from '../streak-status';

import { StreakDayDots } from './StreakDayDots';
import type { StreakId } from '../state/contract';

const STATUS_ICON: Record<StatusIcon, IconName> = {
  check: { ios: 'checkmark', android: 'check' },
  moon: { ios: 'moon.fill', android: 'dark_mode', androidFilled: true },
  sun: { ios: 'sun.max', android: 'wb_sunny' },
  book: { ios: 'book', android: 'menu_book' },
};

/**
 * One of the two streak cards on the rewards screen, as the frame: the name with a sparkle, the number of days (or «ابدأ
 * اليوم» before the first day), the last seven days, the status line with its icon, and the longest streak when there is
 * one. The card's label names the streak, its number, its status and its longest run.
 */
export function StreakCard({
  streak,
  title,
  start,
  startLabel,
  count,
  unit,
  states,
  status,
  statusIcon,
  tone,
  longest,
  accessibilityLabel,
  onPress,
  testID,
}: {
  streak: StreakId;
  title: string;
  /** No day yet: the number is replaced by «ابدأ اليوم». */
  start: boolean;
  startLabel: string;
  /** The formatted number of days. */
  count: string;
  unit: string;
  states: readonly DayState[];
  status: string;
  statusIcon: StatusIcon | null;
  /** brand when done, muted before the first day, gold ink while a day is open. */
  tone: 'brand' | 'muted' | 'goldInk';
  /** The «الأطول» line, or null when the longest run is zero. */
  longest: string | null;
  accessibilityLabel: string;
  onPress: () => void;
  testID?: string;
}) {
  const { colors } = useTheme();

  return (
    <V2Card accessibilityLabel={accessibilityLabel} onPress={onPress} style={{ flex: 1, gap: 8, padding: 14 }} testID={testID} variant="gold">
      <View style={{ alignItems: 'center', flexDirection: 'row', gap: 6 }}>
        <SvgXml accessible={false} xml={streakStarXml(colors.gold, colors.surfaceRaised, 14)} />
        <UiText style={{ color: colors.gold }} variant="label" weight={500}>
          {title}
        </UiText>
      </View>
      {start ? (
        <UiText style={{ fontSize: 24, lineHeight: 40 }} variant="displayMd" weight={700}>
          {startLabel}
        </UiText>
      ) : (
        <View style={{ alignItems: 'baseline', flexDirection: 'row', gap: 6 }}>
          <UiText style={{ fontSize: 40, lineHeight: 40 }} variant="displayLg" weight={700}>
            {count}
          </UiText>
          <UiText tone="muted" variant="caption">
            {unit}
          </UiText>
        </View>
      )}
      <StreakDayDots states={states} streak={streak} />
      <View style={{ alignItems: 'center', flexDirection: 'row', gap: 4 }}>
        {statusIcon === null ? null : <Icon color={tone === 'brand' ? colors.brand : tone === 'goldInk' ? colors.goldInk : colors.inkMuted} name={STATUS_ICON[statusIcon]} size={14} />}
        <UiText tone={tone} variant="label" weight={600}>
          {status}
        </UiText>
      </View>
      {longest === null ? null : (
        <UiText style={{ fontSize: 11, lineHeight: 16 }} tone="muted" variant="label">
          {longest}
        </UiText>
      )}
    </V2Card>
  );
}
