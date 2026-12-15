import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { useTheme } from '@/core/theme';

const GLASS_FILL_OPACITY = 0.14;

/**
 * A glass shape on the hero (ADR 0116): a heroInk fill at 14% and a heroInk border at `borderOpacity`. The alpha sits on
 * overlay layers, so the tokens hold the colour and no raw rgba is needed.
 */
export function HomeGlass({
  size,
  radius,
  borderOpacity = 0.3,
  children,
  testID,
}: {
  size: number;
  radius: number;
  borderOpacity?: number;
  children?: ReactNode;
  testID?: string;
}) {
  const theme = useTheme();

  return (
    <View
      style={{ alignItems: 'center', borderRadius: radius, height: size, justifyContent: 'center', overflow: 'hidden', width: size }}
      testID={testID}
    >
      <View
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, { backgroundColor: theme.colors.heroInk, opacity: GLASS_FILL_OPACITY }]}
      />
      <View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          { borderColor: theme.colors.heroInk, borderRadius: radius, borderWidth: theme.stroke.hairline, opacity: borderOpacity },
        ]}
      />
      {children}
    </View>
  );
}
