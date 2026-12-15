import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { formatNumber } from '@/core/i18n';
import { useLocale } from '@/core/i18n/useLocale';
import { useTheme } from '@/core/theme';
import { Icon, type IconName } from '@/shared/ui/Icon';
import { UiText } from '@/shared/ui';

import type { WeekDay } from '../data/types';

import { ProgressArc } from './ProgressArc';

const CHECK: IconName = { ios: 'checkmark', android: 'check' };

// The frame's two sizes: 32 pt with stroke 3 (regular), 22 pt with stroke 2.5 (small).
const SIZES = {
  regular: { circle: 32, check: 16, stroke: 3, gap: 1, letter: 12 },
  small: { circle: 22, check: 12, stroke: 2.5, gap: 0.75, letter: 11 },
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
 * One day of the week row: a filled check when the goal is met, a partial ring for today, and a hairline circle for
 * a missed or future day. Never red, never a cross (ADR 0118 §6). One accessible element per day.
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
      style={{ alignItems: 'center', flex: 1, gap: 4 }}
      testID={testID}
    >
      <View style={{ height: dims.circle, width: dims.circle }}>
        {met ? (
          <View
            style={{
              alignItems: 'center',
              backgroundColor: theme.colors.brand,
              borderRadius: dims.circle / 2,
              height: dims.circle,
              justifyContent: 'center',
              width: dims.circle,
            }}
          >
            <Icon color={theme.colors.onBrand} name={CHECK} size={dims.check} />
          </View>
        ) : today ? (
          <ProgressArc fraction={day.fraction} gap={dims.gap} size={dims.circle} stroke={dims.stroke} />
        ) : (
          <View
            style={{
              borderColor: theme.colors.line,
              borderRadius: dims.circle / 2,
              borderWidth: theme.stroke.hairline,
              height: dims.circle,
              width: dims.circle,
            }}
          />
        )}
      </View>
      <UiText
        align="center"
        tone={today ? 'ink' : 'muted'}
        variant="label"
        weight={today ? 700 : 400}
        style={{ fontSize: dims.letter, lineHeight: dims.letter + 4 }}
      >
        {letter}
      </UiText>
    </View>
  );
}
