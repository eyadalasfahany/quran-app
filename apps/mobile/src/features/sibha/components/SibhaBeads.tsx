import { duration } from '@quran/design-tokens';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeOut, useReducedMotion } from 'react-native-reanimated';
import Svg, { Circle, Defs, Ellipse, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

import { useTheme } from '@/core/theme';
import { easeOut } from '@/core/theme/motion';

import { beadMaterials } from '../art/bead-materials';
import {
  SIBHA_BEAD_COUNT,
  SIBHA_COUNTER_HEIGHT_RATIO,
  SIBHA_RING_SIZE,
  SIBHA_STRING_RADIUS,
  sibhaFilledBeads,
  sibhaLap,
} from '../data/ring-layout';
import { SibhaBeadLayer } from './SibhaBeadLayer';

// A new string (another target, or the next lap) fades in over the old one as it fades out.
const STRING_IN = FadeIn.duration(duration.standard).easing(easeOut);
const STRING_OUT = FadeOut.duration(duration.standard).easing(easeOut);
// The tassel (Figma, 109:1972): from 170 to 220 under the ring's centre, 21.5 wide, 13 fine strands, light and dark in
// turn, with ragged ends.
const TASSEL_TOP = 170;
const STRANDS = Array.from({ length: 13 }, (_, index) => ({
  bottom: 220 - ((index * 3) % 4),
  light: index % 2 === 1,
  x: index - 6,
}));

/**
 * The misbaha's bead string (SibhaV2, SibhaV2Dark): `beads` beads on a thin gold thread, one lap per round of `round`
 * counts, with the imam bead, its collar and the tassel below. The beads live in a SibhaBeadLayer keyed by the string and
 * the lap: a count moves one bead inside the layer, and a new target or a finished lap fades the next layer in over the
 * old one (the first bead of a new lap then springs in). Under Reduce Motion everything is set at once. Decorative, so it
 * is hidden from screen readers and takes no touches. The static parts are drawn in the 300 box and scaled by the viewBox.
 */
export function SibhaBeads({
  count,
  size,
  beads = SIBHA_BEAD_COUNT,
  round = beads,
  testID = 'sibha-beads',
}: {
  count: number;
  size: number;
  /** Beads on the string (sibhaString). */
  beads?: number;
  /** Counts in one lap of the string (sibhaString); a bead stands for round ÷ beads counts. */
  round?: number;
  testID?: string;
}) {
  const theme = useTheme();
  const materials = beadMaterials(theme.name);
  const reduceMotion = useReducedMotion();
  const filled = sibhaFilledBeads(count, beads, round);
  const lap = sibhaLap(count, round);
  // A layer mounts where it should start: a lap reached by one more count starts empty, so its first bead springs in;
  // anything else (first mount, another target, a reset) starts as it is. The last render's string is kept in state,
  // React's pattern for reading the previous render.
  const [seen, setSeen] = useState({ beads, count, round, startAt: filled });
  let startAt = seen.startAt;
  if (seen.beads !== beads || seen.count !== count || seen.round !== round) {
    const nextLap =
      !reduceMotion &&
      lap !== sibhaLap(seen.count, seen.round) &&
      count === seen.count + 1 &&
      beads === seen.beads &&
      round === seen.round;
    startAt = nextLap ? 0 : filled;
    setSeen({ beads, count, round, startAt });
  }

  const height = size * SIBHA_COUNTER_HEIGHT_RATIO;
  const half = SIBHA_RING_SIZE / 2;

  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
      style={{ direction: 'ltr', height, left: 0, position: 'absolute', top: 0, width: size }}
      testID={testID}
    >
      <Svg height={height} viewBox={`${-half} ${-half} ${SIBHA_RING_SIZE} ${SIBHA_RING_SIZE * SIBHA_COUNTER_HEIGHT_RATIO}`} width={size}>
        <Defs>
          <LinearGradient id="sibha-imam" x1="0" x2="1" y1="0" y2="0">
            <Stop offset="0" stopColor={materials.imam[0]} />
            <Stop offset="0.4" stopColor={materials.imam[1]} />
            <Stop offset="1" stopColor={materials.imam[2]} />
          </LinearGradient>
          <LinearGradient id="sibha-tassel" x1="0" x2="1" y1="0" y2="0">
            <Stop offset="0" stopColor={materials.tassel[0]} />
            <Stop offset="0.5" stopColor={materials.tassel[1]} />
            <Stop offset="1" stopColor={materials.tassel[0]} />
          </LinearGradient>
        </Defs>
        <Circle cx={0} cy={0} fill="none" r={SIBHA_STRING_RADIUS} stroke={materials.string} strokeOpacity={0.7} strokeWidth={1.2} />
        <Path
          d={`M-4.5 ${TASSEL_TOP} L4.5 ${TASSEL_TOP} L10 216 L-10 216 Z`}
          fill="url(#sibha-tassel)"
          testID={`${testID}-tassel`}
        />
        {STRANDS.map(({ bottom, light, x }) => (
          <Path
            d={`M${x * 0.7} ${TASSEL_TOP} L${x * 1.65} ${bottom}`}
            key={x}
            stroke={light ? materials.tassel[1] : materials.tassel[0]}
            strokeLinecap="round"
            strokeWidth={1.5}
          />
        ))}
        {/* Figma 109:1984 and 109:1982: a 14 × 10 collar at 161, the 22 × 36 imam egg from 125. */}
        <Rect fill={materials.imam[0]} height={10} rx={2.5} width={14} x={-7} y={161} />
        <Ellipse cx={0} cy={143} fill="url(#sibha-imam)" rx={11} ry={18} testID={`${testID}-imam`} />
      </Svg>
      <Animated.View
        entering={reduceMotion ? undefined : STRING_IN}
        exiting={reduceMotion ? undefined : STRING_OUT}
        key={`${beads}:${round}:${lap}`}
        pointerEvents="none"
        style={StyleSheet.absoluteFill}
      >
        <SibhaBeadLayer beads={beads} filled={filled} materials={materials} size={size} startAt={startAt} testID={testID} />
      </Animated.View>
    </View>
  );
}
