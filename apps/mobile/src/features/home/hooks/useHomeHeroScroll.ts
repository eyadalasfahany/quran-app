import { useTabBarScrollStore } from '@/core/layout/tab-bar-scroll-store';
import {
  Extrapolation,
  interpolate,
  runOnJS,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
} from 'react-native-reanimated';

import {
  HERO_FADE_OPACITY_MIN,
  HERO_FADE_SCROLL_MAX,
  HERO_PIN_TRANSLATE_MAX,
  HERO_SCROLL_PARALLAX_MAX,
} from './home-hero-motion';

function clampInterpolate(value: number, inputMin: number, inputMax: number, outputMin: number, outputMax: number): number {
  if (value <= inputMin) {
    return outputMin;
  }
  if (value >= inputMax) {
    return outputMax;
  }
  const t = (value - inputMin) / (inputMax - inputMin);
  return outputMin + t * (outputMax - outputMin);
}

/**
 * Pure scroll offsets for the fixed hero under the card list (Jest-friendly).
 * Hero stays pinned; cards scroll over it until it is fully covered (opacity 0).
 */
export function homeHeroParallax(scrollY: number, reduceMotion: boolean): { opacity: number; translateY: number } {
  if (reduceMotion) {
    return { opacity: 1, translateY: 0 };
  }
  return {
    opacity: clampInterpolate(scrollY, 0, HERO_FADE_SCROLL_MAX, 1, HERO_FADE_OPACITY_MIN),
    translateY: clampInterpolate(scrollY, 0, HERO_SCROLL_PARALLAX_MAX, 0, HERO_PIN_TRANSLATE_MAX),
  };
}

/** Scroll-linked fixed-hero pin + tab-bar offset. */
export function useHomeHeroScroll() {
  const scrollY = useSharedValue(0);
  const reportOffset = useTabBarScrollStore((state) => state.reportOffset);
  const reduceMotion = useReducedMotion();

  const scrollHandler = useAnimatedScrollHandler({
    onScroll: (event) => {
      scrollY.value = event.contentOffset.y;
      runOnJS(reportOffset)(event.contentOffset.y);
    },
  });

  const heroAnimatedStyle = useAnimatedStyle(() => {
    if (reduceMotion) {
      return { opacity: 1, transform: [{ translateY: 0 }] };
    }
    return {
      opacity: interpolate(scrollY.value, [0, HERO_FADE_SCROLL_MAX], [1, HERO_FADE_OPACITY_MIN], Extrapolation.CLAMP),
      transform: [
        {
          translateY: interpolate(
            scrollY.value,
            [0, HERO_SCROLL_PARALLAX_MAX],
            [0, HERO_PIN_TRANSLATE_MAX],
            Extrapolation.CLAMP,
          ),
        },
      ],
    };
  }, [reduceMotion]);

  return { heroAnimatedStyle, scrollHandler, scrollY };
}
