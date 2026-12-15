import type { ReactNode } from 'react';
import { Pressable, View, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '@/core/theme';

import { useContrastColors } from './useContrastColors';

/**
 * The Redesign v2 card (ADR 0116): a raised surface with a 1 pt cardStroke, radius 24 and padding 16. The gold variant
 * fades from surfaceRaised to cardGradientEnd. With onPress the card is a button.
 */
export function V2Card({
  variant = 'plain',
  children,
  style,
  onPress,
  accessibilityLabel,
  testID,
}: {
  variant?: 'plain' | 'gold';
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
  onPress?: () => void;
  accessibilityLabel?: string;
  testID?: string;
}) {
  const theme = useTheme();
  const { colors } = theme;
  // The stroke strengthens under Increase Contrast (ADR 0012).
  const strokeColor = useContrastColors().cardStroke;
  const box: ViewStyle = {
    backgroundColor: colors.surfaceRaised,
    backgroundImage:
      variant === 'gold' ? `linear-gradient(to bottom, ${colors.surfaceRaised}, ${colors.cardGradientEnd})` : undefined,
    borderColor: strokeColor,
    borderRadius: theme.radius.hero,
    borderWidth: theme.stroke.hairline,
    overflow: 'hidden',
    padding: theme.space[4],
  };

  if (!onPress) {
    return (
      <View accessibilityLabel={accessibilityLabel} style={[box, style]} testID={testID}>
        {children}
      </View>
    );
  }

  return (
    <Pressable
      accessibilityLabel={accessibilityLabel}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [box, style, pressed ? { opacity: theme.opacity.pressed } : null]}
      testID={testID}
    >
      {children}
    </Pressable>
  );
}
