import { Pressable, View } from 'react-native';

import { useTheme } from '@/core/theme';
import { UiText } from '@/shared/ui/UiText';

import { usePlayerPalette } from '../hooks/usePlayerPalette';

export type PlayerChip<T extends number | string> = { value: T; label: string };

// A row of mutually exclusive chips (a radio group, ADR 0116 decision 5). The checked chip takes the accent: its border,
// its label and a wash of it (the frame PlayerV2More). Each chip is at least 44 pt tall and shares the row's width equally.
export function PlayerChipRow<T extends number | string>({
  chips,
  selected,
  onSelect,
  disabled = false,
  testID,
}: {
  chips: PlayerChip<T>[];
  selected: T | null;
  onSelect: (value: T) => void;
  disabled?: boolean;
  testID?: string;
}) {
  const theme = useTheme();
  const palette = usePlayerPalette();

  return (
    <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', gap: theme.space[2] }} testID={testID}>
      {chips.map((chip) => {
        const checked = chip.value === selected;
        return (
          <Pressable
            accessibilityRole="radio"
            accessibilityState={{ checked, disabled }}
            disabled={disabled}
            key={String(chip.value)}
            onPress={() => onSelect(chip.value)}
            style={({ pressed }) => ({
              alignItems: 'center',
              backgroundColor: !checked && pressed ? palette.glassFill : 'transparent',
              overflow: 'hidden',
              borderColor: checked ? palette.accent : palette.line,
              borderRadius: theme.radius.md,
              borderWidth: theme.stroke.hairline,
              flex: 1,
              justifyContent: 'center',
              minHeight: theme.size.touchTarget,
              opacity: disabled ? theme.opacity.disabled : 1,
            })}
            testID={testID ? `${testID}-${String(chip.value)}` : undefined}
          >
            {checked ? (
              <View
                pointerEvents="none"
                style={{ backgroundColor: palette.accent, bottom: 0, end: 0, opacity: theme.opacity.selectedWash, position: 'absolute', start: 0, top: 0 }}
                testID={testID ? `${testID}-${String(chip.value)}-wash` : undefined}
              />
            ) : null}
            <UiText style={{ color: checked ? palette.accent : palette.ink }} variant="subhead" weight={600}>
              {chip.label}
            </UiText>
          </Pressable>
        );
      })}
    </View>
  );
}
