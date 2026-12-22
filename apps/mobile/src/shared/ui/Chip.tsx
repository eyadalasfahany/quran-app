import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { useTheme } from '@/core/theme';

import { UiText } from './UiText';

// Both layouts draw the v2 pill (ADR 0116); the prop stays so callers need no change.
export type ChipLayout = 'sheet' | 'panel';

/**
 * `tinted` is the v2 pill every existing caller gets: brand when selected, chip fill otherwise. `outlined` is the frame's
 * «مصحفي» pill: card fill with a cardStroke border; when selected it is brand-filled with onBrand text and weight 600.
 */
export type ChipVariant = 'tinted' | 'outlined';
/** `md` is the v2 pill (14 pt, a 44 pt tall pill). `sm` is the frame's compact pill (13 pt, 7/14 padding) inside a 44 pt touch area. */
export type ChipSize = 'md' | 'sm';
/** How a selected chip is drawn when the variant is not brand-filled: `filled` (default) or `edge` (brand border and brand text). */
export type ChipSelectedStyle = 'filled' | 'edge';

export function Chip({
  label,
  selected,
  onPress,
  role = 'button',
  trailing,
  testID,
  variant = 'tinted',
  size = 'md',
  selectedStyle = 'filled',
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  role?: 'radio' | 'button' | 'tab';
  /** An icon or other content after the label (the zakat currency chip's chevron). */
  trailing?: ReactNode;
  /** Kept for callers; the v2 chip is a pill at both layouts (ADR 0116). */
  layout?: ChipLayout;
  testID?: string;
  variant?: ChipVariant;
  size?: ChipSize;
  selectedStyle?: ChipSelectedStyle;
}) {
  const theme = useTheme();
  const { colors } = theme;
  const compact = size === 'sm';
  const edge = selectedStyle === 'edge' && variant === 'outlined' && selected;
  const accessibilityState = role === 'radio' ? { checked: selected } : { selected };

  const fill = (pressed: boolean): string => {
    if (variant === 'outlined') {
      if (selected && !edge) {
        return colors.brand;
      }
      return pressed ? colors.fillSecondary : colors.surfaceRaised;
    }
    if (selected) {
      return colors.brand;
    }
    return pressed ? colors.fillSecondary : colors.chip;
  };

  const border = (): string => {
    if (variant === 'outlined') {
      return selected ? colors.brand : colors.cardStroke;
    }
    return selected ? colors.brand : colors.chip;
  };

  const ink = (): string => {
    if (variant === 'outlined') {
      if (selectedStyle === 'edge') {
        return selected ? colors.brand : colors.inkMuted;
      }
      return selected ? colors.onBrand : colors.ink;
    }
    return selected ? colors.onBrand : colors.goldInk;
  };

  const weight = (): 400 | 500 | 600 => {
    if (variant === 'outlined') {
      if (selectedStyle === 'edge') {
        return selected ? 600 : 400;
      }
      return selected ? 600 : 500;
    }
    return 500;
  };

  const pill = (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole={role}
      accessibilityState={accessibilityState}
      onPress={onPress}
      style={({ pressed }) => ({
        alignItems: 'center',
        backgroundColor: fill(pressed),
        borderColor: border(),
        borderRadius: theme.radius.pill,
        borderWidth: variant === 'outlined' ? 1 : theme.stroke.hairline,
        flexDirection: 'row',
        ...(compact
          ? { flexShrink: 0, justifyContent: 'center', paddingHorizontal: 14, paddingVertical: 7 }
          : { minHeight: theme.size.touchTarget, paddingHorizontal: variant === 'outlined' ? theme.space[4] : theme.size.chipPaddingX }),
      })}
      testID={testID}
    >
      {/* One line: in the sheet's horizontal row Android wrapped «تفسير ابن كثير» and clipped its last word. */}
      <UiText
        numberOfLines={1}
        style={[{ color: ink() }, compact ? { fontSize: 13, lineHeight: 18 } : variant === 'outlined' ? { fontSize: 14, lineHeight: 20 } : null]}
        variant={compact ? 'label' : 'caption'}
        weight={weight()}
      >
        {label}
      </UiText>
      {trailing}
    </Pressable>
  );

  if (!compact) {
    return pill;
  }

  return (
    <View style={{ alignItems: 'center', justifyContent: 'center', minHeight: theme.size.touchTarget }} testID={testID ? `${testID}-area` : undefined}>
      {pill}
    </View>
  );
}
