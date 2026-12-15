import type { ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '@/core/theme';

/**
 * One block inside the home hero (frame «HomeV2»): plain spacing, or a glass panel like the prayer timeline.
 * Keeps header / next prayer / sun path / timeline as separate sections instead of one flat stack.
 */
export function HomeHeroSection({
  children,
  glass = false,
  padded = false,
  style,
  testID,
}: {
  children: ReactNode;
  glass?: boolean;
  /** Inner padding when `glass` (next-prayer card). Timeline brings its own padding. */
  padded?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}) {
  const theme = useTheme();
  const { colors } = theme;

  if (!glass) {
    return (
      <View style={style} testID={testID}>
        {children}
      </View>
    );
  }

  return (
    <View
      pointerEvents="box-none"
      style={[
        {
          borderRadius: 22,
          overflow: 'hidden',
          ...(padded ? { paddingHorizontal: theme.space[4], paddingVertical: theme.space[3] } : null),
        },
        style,
      ]}
      testID={testID}
    >
      <View
        pointerEvents="none"
        style={{ backgroundColor: colors.heroInk, bottom: 0, left: 0, opacity: 0.1, position: 'absolute', right: 0, top: 0 }}
      />
      <View
        pointerEvents="none"
        style={{
          borderColor: colors.heroInk,
          borderRadius: 22,
          borderWidth: theme.stroke.hairline,
          bottom: 0,
          left: 0,
          opacity: 0.5,
          position: 'absolute',
          right: 0,
          top: 0,
        }}
      />
      {children}
    </View>
  );
}
