import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { formatNumber } from '@/core/i18n';
import { useLocale } from '@/core/i18n/useLocale';
import { useTheme } from '@/core/theme';
import { Icon, type IconName, UiText, V2Ring } from '@/shared/ui';

import type { WeekDay } from '../data/types';

const CHECK: IconName = { ios: 'checkmark', android: 'check' };

// The frame's two sizes (screens/frames/redesign-v2): 34 pt (the stats page) and 28 pt (the Home card).
const SIZES = {
  regular: { circle: 34, check: 14, stroke: 3, letter: 11 },
  small: { circle: 28, check: 12, stroke: 2.5, letter: 11 },
} as const;

// Index is the weekday (0 = Sunday); the letters come from the ICU-style keys in readingStats.dayInitial.
const INITIAL_KEYS = [
  'readingStats.dayInitial.0',
  'readingStats.dayInitial.1',
  'readingStats.dayInitial.2',
  'readingStats.dayInitial.3',
  'readingStats.dayInitial.4',
  'readingStats.dayInitial.5',
  'readingStats.dayInitial.6',
] as const;
const NAME_KEYS = [
  'readingStats.dayName.0',
  'readingStats.dayName.1',
  'readingStats.dayName.2',
  'readingStats.dayName.3',
  'readingStats.dayName.4',
  'readingStats.dayName.5',
  'readingStats.dayName.6',
] as const;

/**
 * One day of the week row (Redesign v2): a gold gradient disc with a white check when the goal is met, a gold arc on a
 * gold-soft track for today, and a thin track-coloured ring for a missed or future day. Never red, never a cross
 * (ADR 0118 §6). One accessible element per day.
 */
export function WeekGoalDay({
  day,
  target,
  size,
  testID,
}: {
  day: WeekDay;
  target: number;
  size: 'regular' | 'small';
  testID?: string;
}) {
  const theme = useTheme();
  const { colors } = theme;
  const { t } = useTranslation();
  const locale = useLocale();
  const dims = SIZES[size];
  const today = day.state === 'today';
  const met = day.state === 'met';
  const name = t(NAME_KEYS[day.weekday] ?? NAME_KEYS[0]);
  const label = met
    ? `${name}${t('readingStats.week.goalMet')}`
    : today
      ? `${name}${t('readingStats.week.today', {
          count: target,
          pages: formatNumber(day.pages, locale),
          target: formatNumber(target, locale),
        })}`
      : name;
  const letter = t(INITIAL_KEYS[day.weekday] ?? INITIAL_KEYS[0]);

  return (
    <View
      accessibilityLabel={label}
      accessibilityRole="text"
      accessible
      style={{ alignItems: 'center', flex: 1, gap: 6 }}
      testID={testID}
    >
      <View style={{ height: dims.circle, width: dims.circle }}>
        {met ? (
          <View
            style={{
              alignItems: 'center',
              backgroundImage: `linear-gradient(135deg, ${colors.goldBright}, ${colors.gold})`,
              borderRadius: dims.circle / 2,
              height: dims.circle,
              justifyContent: 'center',
              width: dims.circle,
            }}
            testID={testID ? `${testID}-disc` : undefined}
          >
            <Icon color={colors.iconTileInk} name={CHECK} size={dims.check} />
          </View>
        ) : today ? (
          <V2Ring
            fill={colors.gold}
            progress={day.fraction}
            size={dims.circle}
            stroke={dims.stroke}
            testID={testID ? `${testID}-ring` : undefined}
            track={colors.highlightGold}
          />
        ) : (
          <View
            style={{
              borderColor: colors.cardStroke,
              borderRadius: dims.circle / 2,
              borderWidth: 1.5,
              height: dims.circle,
              width: dims.circle,
            }}
          />
        )}
      </View>
      <UiText
        align="center"
        tone={day.isToday ? 'ink' : 'muted'}
        variant="label"
        weight={day.isToday ? 600 : 400}
        style={{ fontSize: dims.letter, lineHeight: dims.letter + 4 }}
      >
        {letter}
      </UiText>
    </View>
  );
}
