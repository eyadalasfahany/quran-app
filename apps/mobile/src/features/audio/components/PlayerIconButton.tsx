import { Pressable } from 'react-native';

import { useTheme } from '@/core/theme';
import { BufferingRing } from '@/shared/ui/BufferingRing';
import { GradientFill } from '@/shared/ui/GradientFill';
import { Icon, type IconName } from '@/shared/ui/Icon';

import { usePlayerPalette } from '../hooks/usePlayerPalette';

// A player glyph in a hit area of at least 44 pt. Colours are the player palette, never the theme's ink.
export function PlayerIconButton({
  icon,
  label,
  onPress,
  disabled = false,
  hitSize = 44,
  glyphSize = 22,
  background,
  gradient,
  radius,
  glyphColor,
  mirrorInRtl = false,
  starting = false,
  testID,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  disabled?: boolean;
  hitSize?: number;
  glyphSize?: number;
  background?: string;
  /** A left-to-right gradient fill (the play disc, ADR 0116); it takes precedence over `background`. */
  gradient?: readonly [string, string];
  /** Corner radius; the default is a full circle. */
  radius?: number;
  glyphColor?: string;
  /** Previous/next glyphs flip with the layout direction; play and pause never do (ADR 0029). */
  mirrorInRtl?: boolean;
  /** Audio is starting from this button: the glyph is the caller's pause and a buffering ring turns around it. */
  starting?: boolean;
  testID?: string;
}) {
  const theme = useTheme();
  const palette = usePlayerPalette();
  const side = Math.max(hitSize, theme.size.touchTarget);
  const ringColor = glyphColor ?? palette.ink;

  return (
    <BufferingRing active={starting} color={ringColor} size={side}
      testID={testID ? `${testID}-ring` : undefined}
    >
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      accessibilityState={{ busy: starting || undefined, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={{
        alignItems: 'center',
        backgroundColor: gradient ? 'transparent' : (background ?? 'transparent'),
        borderRadius: radius ?? theme.radius.pill,
        height: side,
        justifyContent: 'center',
        opacity: disabled ? theme.opacity.disabled : 1,
        overflow: 'hidden',
        width: side,
      }}
      testID={testID}
    >
      {gradient ? <GradientFill colors={gradient} testID={testID ? `${testID}-gradient` : undefined} /> : null}
      <Icon
        color={ringColor}
        mirrorInRtl={mirrorInRtl}
        name={icon}
        size={glyphSize}
        testID={testID ? `${testID}-icon` : undefined}
      />
    </Pressable>
    </BufferingRing>
  );
}
