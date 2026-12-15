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

const PARALLAX_SCROLL_MAX = 160;
const PARALLAX_TRANSLATE_MAX = -24;
const FADE_SCROLL_MAX = 120;
const FADE_OPACITY_MIN = 0.55;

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

/** Pure scroll offsets for the hero parallax (Jest-friendly). */
export function homeHeroParallax(scrollY: number, reduceMotion: boolean): { opacity: number; translateY: number } {
  if (reduceMotion) {
    return { opacity: 1, translateY: 0 };
  }
  return {
    opacity: clampInterpolate(scrollY, 0, FADE_SCROLL_MAX, 1, FADE_OPACITY_MIN),
    translateY: clampInterpolate(scrollY, 0, PARALLAX_SCROLL_MAX, 0, PARALLAX_TRANSLATE_MAX),
  };
}

/** Scroll-linked hero fade and lift, plus tab-bar offset reporting. */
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
      opacity: interpolate(scrollY.value, [0, FADE_SCROLL_MAX], [1, FADE_OPACITY_MIN], Extrapolation.CLAMP),
      transform: [
        {
          translateY: interpolate(scrollY.value, [0, PARALLAX_SCROLL_MAX], [0, PARALLAX_TRANSLATE_MAX], Extrapolation.CLAMP),
        },
      ],
    };
  }, [reduceMotion]);

  return { heroAnimatedStyle, scrollHandler };
}