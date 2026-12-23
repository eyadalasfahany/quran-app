import { Pressable, View } from 'react-native';

import { useTheme } from '@/core/theme';
import { UiText } from '@/shared/ui/UiText';

import type { DayState } from '../data/streak';

/**
 * One day of the month grid, as the frame: a 36 pt circle with the number at 13 pt inside a 44 pt cell. The fill and the
 * ring carry the state, the label carries it too. A day with no state (before the first use) and a future day are plain
 * numbers, never drawn or named as missed.
 */
export function StreakDayCell({
  day,
  state,
  future,
  label,
  testID,
}: {
  day: string;
  state: DayState;
  future: boolean;
  label: string;
  testID?: string;
}) {
  const { colors } = useTheme();
  const circle = 36;
  const filled = state === 'read' || state === 'makeup' || state === 'today';
  const dimmed = future || state === 'none';
  const ring = state === 'makeup' ? colors.goldBright : state === 'today' ? colors.brand : null;
  const dashed = state === 'paused';
  const background = filled ? colors.brand : state === 'missed' ? colors.cardStroke : 'transparent';
  const ink = filled ? colors.onBrand : state === 'missed' ? colors.inkMuted : dimmed ? colors.inkMuted : colors.ink;

  return (
    <Pressable
      accessible
      accessibilityLabel={label}
      accessibilityRole="text"
      accessibilityState={{ disabled: future }}
      style={{ alignItems: 'center', justifyContent: 'center', minHeight: 44, minWidth: 44, opacity: future ? 0.55 : 1 }}
      testID={testID}
    >
      {ring === null ? null : (
        <View
          style={{ borderColor: ring, borderRadius: (circle + 4) / 2, borderWidth: 2, height: circle + 4, position: 'absolute', width: circle + 4 }}
        />
      )}
      <View
        style={{
          alignItems: 'center',
          backgroundColor: background,
          borderColor: dashed ? colors.inkMuted : 'transparent',
          borderRadius: circle / 2,
          borderStyle: dashed ? 'dashed' : 'solid',
          borderWidth: dashed ? 1.5 : 0,
          height: circle,
          justifyContent: 'center',
          width: circle,
        }}
      >
        <UiText style={{ color: ink }} variant="caption" weight={filled ? 600 : 400}>
          {day}
        </UiText>
      </View>
    </Pressable>
  );
}
