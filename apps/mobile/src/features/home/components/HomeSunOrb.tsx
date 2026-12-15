import type { StyleProp, ViewStyle } from 'react-native';
import Animated, { type AnimatedStyle } from 'react-native-reanimated';

import { useTheme } from '@/core/theme';

import { SUN_ORB_MID_OPACITY_MAX } from '../hooks/home-hero-motion';

const OUTER_SIZE = 52;
const MID_SIZE = 30;
const CORE_SIZE = 15;
const OUTER_OPACITY = 0.24;

type OrbLayerStyle = StyleProp<AnimatedStyle<StyleProp<ViewStyle>>>;

/**
 * Layered day sun for the home hero arc (frame «HomeV2»). Decorative; motion styles come from `useHomeSunIdle`.
 */
export function HomeSunOrb({
  coreStyle,
  midGlowStyle,
  outerBloomStyle,
  testID = 'home-sun-orb',
}: {
  coreStyle: OrbLayerStyle;
  midGlowStyle: OrbLayerStyle;
  outerBloomStyle: OrbLayerStyle;
  testID?: string;
}) {
  const theme = useTheme();
  const { colors } = theme;

  return (
    <Animated.View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
      style={{ alignItems: 'center', height: OUTER_SIZE, justifyContent: 'center', width: OUTER_SIZE }}
      testID={testID}
    >
      <Animated.View
        style={[
          outerBloomStyle,
          {
            backgroundColor: colors.heroAccent,
            borderRadius: OUTER_SIZE / 2,
            height: OUTER_SIZE,
            opacity: OUTER_OPACITY,
            position: 'absolute',
            width: OUTER_SIZE,
          },
        ]}
        testID={`${testID}-outer`}
      />
      <Animated.View
        style={[
          midGlowStyle,
          {
            backgroundColor: colors.heroAccent,
            borderRadius: MID_SIZE / 2,
            height: MID_SIZE,
            opacity: SUN_ORB_MID_OPACITY_MAX,
            position: 'absolute',
            width: MID_SIZE,
          },
        ]}
        testID={`${testID}-mid`}
      />
      <Animated.View
        style={[
          coreStyle,
          {
            backgroundColor: colors.heroAccent,
            borderColor: colors.heroInk,
            borderRadius: CORE_SIZE / 2,
            borderWidth: 1,
            height: CORE_SIZE,
            width: CORE_SIZE,
          },
        ]}
        testID={`${testID}-sun`}
      />
    </Animated.View>
  );
}