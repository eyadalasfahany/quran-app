import { memo } from 'react';
import { StyleSheet } from 'react-native';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';

import { beadGradient, type BeadMaterials } from '../art/bead-materials';
import {
  SIBHA_BEAD_RADIUS,
  SIBHA_BEAD_START,
  SIBHA_CURRENT_BEAD_RADIUS,
  SIBHA_RING_SIZE,
  SIBHA_STRING_RADIUS,
} from '../data/ring-layout';

// The current bead is drawn this much larger than the others, whatever their size.
const CURRENT_SCALE = SIBHA_CURRENT_BEAD_RADIUS / SIBHA_BEAD_RADIUS;

function clamp01(value: number): number {
  'worklet';
  return Math.min(Math.max(value, 0), 1);
}

/**
 * How bead `index` looks at a count position `progress` (the beads counted, as a float while it springs). `shift` is how
 * far it sits past the gap (1 = beyond it, 0 = before it); `stone`, `gold` and `current` are its three looks' weights,
 * which sum to 1. At a whole progress k, beads under k − 1 are gold, bead k − 1 is current and the rest are stone; in
 * between, the moving bead blends from stone to current and the one behind it from current to gold.
 */
export function sibhaBeadLook(index: number, progress: number) {
  'worklet';
  const reached = progress - 1;
  return {
    current: clamp01(1 - Math.abs(index - reached)),
    gold: clamp01(reached - index),
    shift: clamp01(index - progress + 1),
    stone: clamp01(index - reached),
  };
}

/**
 * The bead's centre from the string box's top-left corner, at a gap position `shift`, for a box of side `size` and the
 * string's `step` and `gap` in degrees (sibhaStringSpacing).
 */
export function sibhaBeadCentre(index: number, shift: number, size: number, step: number, gap: number) {
  'worklet';
  const scale = size / SIBHA_RING_SIZE;
  const degrees = SIBHA_BEAD_START - index * step - gap * shift;
  const radians = (degrees * Math.PI) / 180;
  return {
    x: size / 2 + SIBHA_STRING_RADIUS * scale * Math.cos(radians),
    y: size / 2 + SIBHA_STRING_RADIUS * scale * Math.sin(radians),
  };
}

function SibhaBeadView({
  index,
  progress,
  size,
  spacing,
  materials,
  testID,
}: {
  index: number;
  progress: SharedValue<number>;
  size: number;
  /** The string's spacing for its bead count (sibhaStringSpacing): degrees between beads, the gap, the bead radius. */
  spacing: { step: number; gap: number; radius: number };
  materials: BeadMaterials;
  testID?: string;
}) {
  const radius = spacing.radius * (size / SIBHA_RING_SIZE);
  const { gap, step } = spacing;

  // Position and size follow the progress on the UI thread, so a count re-renders no bead.
  const placeStyle = useAnimatedStyle(() => {
    const look = sibhaBeadLook(index, progress.value);
    const { x, y } = sibhaBeadCentre(index, look.shift, size, step, gap);
    return {
      transform: [
        { translateX: x - radius },
        { translateY: y - radius },
        { scale: 1 + (CURRENT_SCALE - 1) * look.current },
      ],
    };
  }, [gap, index, radius, size, step]);
  const stoneStyle = useAnimatedStyle(() => ({ opacity: sibhaBeadLook(index, progress.value).stone }), [index]);
  const goldStyle = useAnimatedStyle(() => ({ opacity: sibhaBeadLook(index, progress.value).gold }), [index]);
  const currentStyle = useAnimatedStyle(() => ({ opacity: sibhaBeadLook(index, progress.value).current }), [index]);

  const round = { borderRadius: radius };

  return (
    <Animated.View
      importantForAccessibility="no"
      pointerEvents="none"
      style={[
        placeStyle,
        round,
        {
          boxShadow: `0 1px 2px ${materials.shadow}`,
          height: radius * 2,
          left: 0,
          position: 'absolute',
          top: 0,
          width: radius * 2,
        },
      ]}
      testID={testID}
    >
      <Animated.View
        style={[StyleSheet.absoluteFill, round, { backgroundImage: beadGradient(materials.stone) }, stoneStyle]}
        testID={testID ? `${testID}-stone` : undefined}
      />
      <Animated.View
        style={[StyleSheet.absoluteFill, round, { backgroundImage: beadGradient(materials.gold) }, goldStyle]}
        testID={testID ? `${testID}-gold` : undefined}
      />
      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          round,
          { backgroundImage: beadGradient(materials.current), boxShadow: `0 0 22px ${materials.glow}` },
          currentStyle,
        ]}
        testID={testID ? `${testID}-current` : undefined}
      />
    </Animated.View>
  );
}

/**
 * One bead of the misbaha's string (SibhaV2). Its place, size and look (stone, gold or the current bead) all follow the
 * string's shared `progress` on the UI thread: as a count springs, the next bead slides across the gap while it blends
 * into the current bead, and the one before it blends into gold. Memoised, so a count never re-renders it. Placed from the
 * top-left of an LTR container, so RTL never mirrors the string.
 */
export const SibhaBead = memo(SibhaBeadView);
