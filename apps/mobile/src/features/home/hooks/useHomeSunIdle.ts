import { useEffect } from 'react';
import { type StyleProp, type ViewStyle } from 'react-native';
import {
  type AnimatedStyle,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { pulseTiming, timing } from '@/core/theme';

import {
  SUN_ORB_CORE_SCALE_MAX,
  SUN_ORB_MID_OPACITY_MAX,
  SUN_ORB_MID_OPACITY_MIN,
  SUN_ORB_OUTER_SCALE_MAX,
} from './home-hero-motion';

type LayerStyle = StyleProp<AnimatedStyle<StyleProp<ViewStyle>>>;

export type HomeSunIdleStyles = {
  coreStyle: LayerStyle;
  midGlowStyle: LayerStyle;
  outerBloomStyle: LayerStyle;
};

/** Idle glow on the hero orb: the sun by day, the moon by night (ADR 0122). Mosque and arc points stay still (spec §12). */
export function useHomeSunIdle(): HomeSunIdleStyles {
  const reduceMotion = useReducedMotion();
  const outerScale = useSharedValue(1);
  const midOpacity = useSharedValue(SUN_ORB_MID_OPACITY_MAX);
  const coreScale = useSharedValue(1);

  useEffect(() => {
    if (reduceMotion) {
      outerScale.value = 1;
      midOpacity.value = SUN_ORB_MID_OPACITY_MAX;
      coreScale.value = 1;
      return;
    }
    const slow = timing('slow');
    outerScale.value = withRepeat(withTiming(SUN_ORB_OUTER_SCALE_MAX, slow), -1, true);
    midOpacity.value = withRepeat(withTiming(SUN_ORB_MID_OPACITY_MIN, pulseTiming()), -1, true);
    coreScale.value = withRepeat(withTiming(SUN_ORB_CORE_SCALE_MAX, slow), -1, true);
  }, [coreScale, midOpacity, outerScale, reduceMotion]);

  const outerBloomStyle = useAnimatedStyle(() => ({
    transform: [{ scale: outerScale.value }],
  }));

  const midGlowStyle = useAnimatedStyle(() => ({
    opacity: midOpacity.value,
  }));

  const coreStyle = useAnimatedStyle(() => ({
    transform: [{ scale: coreScale.value }],
  }));

  return { coreStyle, midGlowStyle, outerBloomStyle };
}
