import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { useTheme } from '@/core/theme';

import { GradientFill } from './GradientFill';
import { OnboardingRadioCheck } from './OnboardingRadioCheck';
import { UiText } from './UiText';

// Padding per density, from the frames: one-line cards (onboarding language) and two-line cards
// (reader settings font picker, mushaf picker).
const PADDING = {
  regular: { horizontal: 16, vertical: 0 },
  compact: { horizontal: 14, vertical: 8 },
} as const;

/**
 * Single radio option (onboarding language, mushaf and reciter, and the reader's settings pickers), the Redesign v2 card
 * (ADR 0116): radius 20 and at least 64 pt tall. Selected, it is a cardGradientEnd gradient with a 1.5 pt goldBright
 * border and a filled brand check; unselected, a surfaceRaised card with a cardStroke border and an outlined ring.
 * `leading` sits at the start, before the text (a 44 pt icon tile on the mushaf step).
 */
export function OnboardingRadioCard({
  selected,
  onPress,
  title,
  subtitle,
  detail,
  trailing,
  leading,
  density = 'regular',
  accessibilityLabel,
  testID,
}: {
  selected: boolean;
  onPress: () => void;
  title: string;
  /** A muted second line under the title. */
  subtitle?: string;
  /** A muted caption at the end of the row. */
  detail?: string;
  trailing?: ReactNode;
  leading?: ReactNode;
  density?: keyof typeof PADDING;
  accessibilityLabel?: string;
  testID?: string;
}) {
  const theme = useTheme();
  const { colors } = theme;
  // The selected card's gold border is 1.5 pt; the padding gives back what the border takes, so nothing moves.
  const border = selected ? theme.stroke.swatch : theme.stroke.hairline;
  const inset = border - theme.stroke.hairline;
  const padding = PADDING[density];

  return (
    <Pressable
      accessibilityLabel={accessibilityLabel ?? (subtitle ? `${title}, ${subtitle}` : title)}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      onPress={onPress}
      style={({ pressed }) => ({
        alignItems: 'center',
        backgroundColor: colors.surfaceRaised,
        borderColor: selected ? colors.goldBright : colors.cardStroke,
        borderRadius: theme.radius.lg,
        borderWidth: border,
        flexDirection: 'row',
        gap: theme.space[3],
        minHeight: 64,
        opacity: pressed ? theme.opacity.pressed : 1,
        overflow: 'hidden',
        paddingHorizontal: padding.horizontal - inset,
        paddingVertical: Math.max(padding.vertical - inset, 0),
      })}
      testID={testID}
    >
      {selected ? <GradientFill colors={[colors.surfaceRaised, colors.cardGradientEnd]} direction="vertical" testID={testID ? `${testID}-gradient` : undefined} /> : null}
      {leading}
      <View style={{ flex: 1, minWidth: 0 }}>
        <UiText variant="body" weight={600}>
          {title}
        </UiText>
        {subtitle ? (
          <UiText tone="muted" variant="label" weight={400}>
            {subtitle}
          </UiText>
        ) : null}
      </View>
      {detail ? (
        <UiText tone="muted" variant="caption">
          {detail}
        </UiText>
      ) : null}
      {trailing}
      <OnboardingRadioCheck selected={selected} />
    </Pressable>
  );
}
