// Production fiqh tab (ADR 0109). Asked without a frame (developer, 6 Dec 2026): the AI-style «thinking» sweep.
import { type ReactNode, useEffect, useState } from 'react';
import { I18nManager, type LayoutChangeEvent, StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { SHIMMER_SWEEP_MS } from '@/core/theme/motion';

/** The bright band's width (pt) and its softer halo on each side: two stacked windows stand in for a gradient. */
const BAND = 36;
const HALO = 90;

/**
 * Text with a light band sweeping across it in reading direction (right to left in Arabic), over and over, while a step
 * is running. `base` is the text as drawn normally; `bright` is the same text in the highlight colour. Both render with
 * the platform's own text layout (Arabic shaping intact); the band is the bright copy seen through a moving window.
 * Reduce Motion, or `active` false, shows only the base text. The bright copies are hidden from screen readers.
 */
export function FiqhShimmerText({
  base,
  bright,
  active,
  testID = 'fiqh-shimmer',
}: {
  base: ReactNode;
  bright: ReactNode;
  active: boolean;
  testID?: string;
}) {
  const reduceMotion = useReducedMotion() ?? false;
  const [width, setWidth] = useState(0);
  const sweep = useSharedValue(0); // 0 → 1 across the text, in reading direction
  const animate = active && !reduceMotion && width > 0;

  useEffect(() => {
    if (!animate) {
      cancelAnimation(sweep);
      return undefined;
    }
    sweep.value = 0;
    sweep.value = withRepeat(withTiming(1, { duration: SHIMMER_SWEEP_MS, easing: Easing.linear }), -1, false);
    return () => {
      cancelAnimation(sweep);
    };
  }, [animate, sweep]);

  const onLayout = (event: LayoutChangeEvent) => setWidth(event.nativeEvent.layout.width);

  return (
    // hugs the text (start-aligned), so the sweep spans the words, not the empty rest of the row
    <View onLayout={onLayout} style={{ alignSelf: 'flex-start', maxWidth: '100%' }} testID={testID}>
      {base}
      {animate ? (
        <>
          <ShimmerWindow bright={bright} opacity={0.45} size={HALO} sweep={sweep} width={width} />
          <ShimmerWindow bright={bright} opacity={1} size={BAND} sweep={sweep} width={width} />
        </>
      ) : null}
    </View>
  );
}

/** One moving window onto the bright copy: the window slides, the copy inside slides back, so the text stays put. */
function ShimmerWindow({
  bright,
  opacity,
  size,
  sweep,
  width,
}: {
  bright: ReactNode;
  opacity: number;
  size: number;
  sweep: { value: number };
  width: number;
}) {
  // Both the window and the copy are anchored at the reading-start edge (`start`, which RN mirrors in RTL). The window
  // travels from just before that edge to just past the far end of the line, so the band crosses every word.
  const sign = I18nManager.isRTL ? -1 : 1;
  const windowStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: sign * (-size + (width + size) * sweep.value) }],
  }));
  const innerStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: -sign * (-size + (width + size) * sweep.value) }],
  }));

  return (
    <Animated.View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
      style={[styles.window, { opacity, width: size }, windowStyle]}
    >
      <Animated.View style={[styles.copy, { width }, innerStyle]}>{bright}</Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  copy: { position: 'absolute', start: 0, top: 0 },
  window: { bottom: 0, overflow: 'hidden', position: 'absolute', start: 0, top: 0 },
});
