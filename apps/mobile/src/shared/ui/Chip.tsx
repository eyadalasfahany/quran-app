import type { ReactNode } from 'react';
import { Pressable } from 'react-native';

import { useTheme } from '@/core/theme';

import { UiText } from './UiText';

// Both layouts draw the v2 pill (ADR 0116); the prop stays so callers need no change.
export type ChipLayout = 'sheet' | 'panel';

export function Chip({
  label,
  selected,
  onPress,
  role = 'button',
  trailing,
  testID,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  role?: 'radio' | 'button';
  /** An icon or other content after the label (the zakat currency chip's chevron). */
  trailing?: ReactNode;
  /** Kept for callers; the v2 chip is a pill at both layouts (ADR 0116). */
  layout?: ChipLayout;
  testID?: string;
}) {
  const theme = useTheme();

  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole={role}
      accessibilityState={role === 'radio' ? { checked: selected } : { selected }}
      onPress={onPress}
      style={({ pressed }) => ({
        alignItems: 'center',
        backgroundColor: selected
          ? theme.colors.brand
          : pressed
            ? theme.colors.fillSecondary
            : theme.colors.chip,
        borderColor: selected ? theme.colors.brand : theme.colors.chip,
        borderRadius: theme.radius.pill,
        borderWidth: theme.stroke.hairline,
        flexDirection: 'row',
        minHeight: theme.size.touchTarget,
        paddingHorizontal: theme.size.chipPaddingX,
      })}
      testID={testID}
    >
      {/* One line: in the sheet's horizontal row Android wrapped «تفسير ابن كثير» and clipped its last word. */}
      <UiText
        numberOfLines={1}
        style={{ color: selected ? theme.colors.onBrand : theme.colors.goldInk }}
        variant="caption"
        weight={500}
      >
        {label}
      </UiText>
      {trailing}
    </Pressable>
  );
}
