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

import { HERO_PIN_TRANSLATE_MAX, HERO_SCROLL_PARALLAX_MAX } from './home-hero-motion';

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
 * Pure on-screen drift of the pinned hero (Jest-friendly). The hero is the scroll content's first child, counter-moved
 * by the scroll offset so it stays behind the cards; this is the slow upward drift on top of that.
 */
export function homeHeroParallax(scrollY: number, reduceMotion: boolean): { translateY: number } {
  if (reduceMotion) {
    return { translateY: 0 };
  }
  return { translateY: clampInterpolate(scrollY, 0, HERO_SCROLL_PARALLAX_MAX, 0, HERO_PIN_TRANSLATE_MAX) };
}

/** Scroll-linked pinned hero (cards scroll over it) + tab-bar offset. */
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

  // translateY = scrollY cancels the scroll, so the hero stays put while later siblings (the cards) move over it.
  const heroAnimatedStyle = useAnimatedStyle(() => {
    const drift = reduceMotion
      ? 0
      : interpolate(scrollY.value, [0, HERO_SCROLL_PARALLAX_MAX], [0, HERO_PIN_TRANSLATE_MAX], Extrapolation.CLAMP);
    return { transform: [{ translateY: scrollY.value + drift }] };
  }, [reduceMotion]);

  return { heroAnimatedStyle, scrollHandler, scrollY };
}
