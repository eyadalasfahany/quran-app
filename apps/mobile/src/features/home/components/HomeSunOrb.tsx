import type { StyleProp, ViewStyle } from 'react-native';
import Animated, { type AnimatedStyle } from 'react-native-reanimated';

import { sunCore, sunGlow, sunRing } from '../art/home-v2-art';

import { HomeArt } from '@/shared/ui/HomeArt';

/** The orb's box: the frame's ring (r 16). The glow (r 70) spills past it, as it does in the frame. */
export const SUN_ORB_BOX = 34;
const GLOW_SIZE = 140;
const CORE_SIZE = 20;

type OrbLayerStyle = StyleProp<AnimatedStyle<StyleProp<ViewStyle>>>;

/**
 * Day sun for the home hero arc, drawn from frame «HomeV2» (sky-asr.svg): a wide soft glow, a faint ring and a gradient
 * core. Decorative; motion styles come from `useHomeSunIdle`.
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
  const glowOffset = (SUN_ORB_BOX - GLOW_SIZE) / 2;

  return (
    <Animated.View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
      style={{ alignItems: 'center', height: SUN_ORB_BOX, justifyContent: 'center', width: SUN_ORB_BOX }}
      testID={testID}
    >
      <Animated.View
        style={[outerBloomStyle, { height: GLOW_SIZE, left: glowOffset, position: 'absolute', top: glowOffset, width: GLOW_SIZE }]}
        testID={`${testID}-outer`}
      >
        <HomeArt height={GLOW_SIZE} width={GLOW_SIZE} xml={sunGlow} />
      </Animated.View>
      <Animated.View style={[midGlowStyle, { left: 0, position: 'absolute', top: 0 }]} testID={`${testID}-mid`}>
        <HomeArt height={SUN_ORB_BOX} width={SUN_ORB_BOX} xml={sunRing} />
      </Animated.View>
      <Animated.View style={coreStyle} testID={`${testID}-sun`}>
        <HomeArt height={CORE_SIZE} width={CORE_SIZE} xml={sunCore} />
      </Animated.View>
    </Animated.View>
  );
}
