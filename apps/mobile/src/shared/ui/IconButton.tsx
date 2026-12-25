import { size } from '@quran/design-tokens';
import { Pressable, StyleSheet } from 'react-native';

import { useGlass, useTheme } from '@/core/theme';

import { GlassSurface } from './GlassSurface';
import { Icon, type IconName } from './Icon';
import { useContrastColors } from './useContrastColors';

export const ICON_BUTTON_SIZE = size.touchTarget;

// `raised`: a surfaceRaised disc with a hairline, the header search button (screens/, #Main).
export type IconButtonVariant = 'plain' | 'filled' | 'track' | 'surface' | 'glass' | 'raised';
// `brand` draws the glyph in the brand colour, for an on state that is not a selected fill (the «أدعيتي» bell).
// `gold` draws it in the readable gold, for a finished mark (a dhikr done).
export type IconButtonTone = 'ink' | 'muted' | 'brand' | 'gold';

export function IconButton({
  icon,
  label,
  onPress,
  pressed,
  variant = 'plain',
  tone = 'ink',
  disabled = false,
  busy = false,
  hint,
  mirrorInRtl = false,
  iconSize,
  /** Translucent glassFill on the solid fallback. Use over Quran text so the disc is not a wash lookalike. */
  frosted = false,
  testID,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  pressed?: boolean;
  variant?: IconButtonVariant;
  /** `muted` draws the glyph in ink-muted, for secondary actions. */
  tone?: IconButtonTone;
  disabled?: boolean;
  /** The action is starting (audio loading): screen readers read the button as busy. */
  busy?: boolean;
  /** Read after the label, for example why a disabled control is unavailable. */
  hint?: string;
  mirrorInRtl?: boolean;
  /** Point size of the glyph; omitted, the Icon default (22 pt) applies. */
  iconSize?: number;
  frosted?: boolean;
  testID?: string;
}) {
  const theme = useTheme();
  const colors = useContrastColors();
  const toneColor = { ink: theme.colors.ink, muted: colors.inkMuted, brand: theme.colors.brand, gold: theme.colors.goldInk }[tone];
  const glyph = pressed ? theme.colors.brand : toneColor;
  const resting = {
    filled: theme.colors.fillSecondary,
    track: theme.colors.fillTrack,
    surface: theme.colors.surfaceRaised,
    plain: 'transparent',
    glass: 'transparent',
    raised: theme.colors.surfaceRaised,
  }[variant];
  // Every round button except `plain` (which sits inside a glass toolbar group) is interactive Liquid Glass where the
  // platform has it (developer, 26 Nov 2026). Without native glass each variant keeps its solid look; `glass` keeps its
  // glassFallback disc.
  const nativeGlass = useGlass();
  const glassy = variant === 'glass' || (nativeGlass && variant !== 'plain');
  // The v2 round control: a surfaceRaised disc with a hairline (ADR 0116). `plain` keeps no background.
  const raised = (variant === 'raised' || variant === 'surface') && !glassy;

  const glyphView = (
    <Icon
      color={glyph}
      mirrorInRtl={mirrorInRtl}
      name={icon}
      size={iconSize}
      testID={testID ? `${testID}-icon` : undefined}
    />
  );

  return (
    <Pressable
      accessibilityHint={hint}
      accessibilityLabel={label}
      accessibilityRole="button"
      accessibilityState={pressed === undefined && !disabled && !busy ? undefined : { busy: busy || undefined, disabled, selected: pressed }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed: touching }) => ({
        alignItems: 'center',
        backgroundColor: pressed || touching ? theme.colors.glassSelected : glassy ? 'transparent' : resting,
        borderColor: raised ? colors.line : undefined,
        borderRadius: theme.radius.pill,
        borderWidth: raised ? theme.stroke.hairline : 0,
        height: theme.size.touchTarget,
        justifyContent: 'center',
        opacity: disabled ? theme.opacity.disabled : 1,
        width: theme.size.touchTarget,
      })}
      testID={testID}
    >
      {glassy ? (
        // Interactive glass is the button face, with the glyph inside it, so it bubbles and stretches under the finger.
        <GlassSurface
          interactive
          radius="pill"
          style={[
            StyleSheet.absoluteFill,
            { alignItems: 'center', justifyContent: 'center' },
            frosted
              ? {
                  backgroundColor: theme.colors.glassFill,
                  borderColor: theme.colors.glassStroke,
                  borderWidth: StyleSheet.hairlineWidth,
                  boxShadow: theme.shadows.glass,
                }
              : null,
          ]}
          testID={testID ? `${testID}-glass` : undefined}
        >
          {glyphView}
        </GlassSurface>
      ) : (
        glyphView
      )}
    </Pressable>
  );
}
