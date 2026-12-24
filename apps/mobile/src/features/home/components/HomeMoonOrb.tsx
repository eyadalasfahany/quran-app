import type { StyleProp, ViewStyle } from 'react-native';
import Animated, { type AnimatedStyle } from 'react-native-reanimated';

import { moonGlow, moonHero, moonRing } from '../art/home-v2-art';

import { HomeArt } from '@/shared/ui/HomeArt';

/** The orb's box: the frame's ring (r 19). The glow (r 64) spills past it, as it does in the frame. */
export const MOON_ORB_BOX = 40;
const GLOW_SIZE = 128;
const CORE_SIZE = 30;

type OrbLayerStyle = StyleProp<AnimatedStyle<StyleProp<ViewStyle>>>;

/**
 * Night moon for the home hero arc, drawn from frame «HomeV2» (sky-night.svg): a wide soft glow, a faint ring and the
 * crescent. The night twin of `HomeSunOrb`, with the same layers and the same idle motion from `useHomeSunIdle`.
 */
export function HomeMoonOrb({
  coreStyle,
  midGlowStyle,
  outerBloomStyle,
  testID = 'home-moon-orb',
}: {
  coreStyle: OrbLayerStyle;
  midGlowStyle: OrbLayerStyle;
  outerBloomStyle: OrbLayerStyle;
  testID?: string;
}) {
  const glowOffset = (MOON_ORB_BOX - GLOW_SIZE) / 2;

  return (
    <Animated.View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
      style={{ alignItems: 'center', height: MOON_ORB_BOX, justifyContent: 'center', width: MOON_ORB_BOX }}
      testID={testID}
    >
      <Animated.View
        style={[outerBloomStyle, { height: GLOW_SIZE, left: glowOffset, position: 'absolute', top: glowOffset, width: GLOW_SIZE }]}
        testID={`${testID}-outer`}
      >
        <HomeArt height={GLOW_SIZE} width={GLOW_SIZE} xml={moonGlow} />
      </Animated.View>
      <Animated.View style={[midGlowStyle, { left: 0, position: 'absolute', top: 0 }]} testID={`${testID}-mid`}>
        <HomeArt height={MOON_ORB_BOX} width={MOON_ORB_BOX} xml={moonRing} />
      </Animated.View>
      <Animated.View style={coreStyle} testID={`${testID}-core`}>
        <HomeArt height={CORE_SIZE} width={CORE_SIZE} xml={moonHero} />
      </Animated.View>
    </Animated.View>
  );
}
