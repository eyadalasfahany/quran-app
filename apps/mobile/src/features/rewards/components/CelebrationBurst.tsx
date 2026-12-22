import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, Path, RadialGradient, Stop } from 'react-native-svg';

import { timing, useTheme } from '@/core/theme';
import { raySpinTiming } from '@/core/theme/motion';

import { CONFETTI, SPARKLES } from '../art/celebration-pieces';

import { CelebrationConfetti } from './CelebrationConfetti';
import { CelebrationSparkle } from './CelebrationSparkle';

/** The stage is the frame's 172 pt box; the rays reach 34 pt past it on every side (`.rw-rays` inset -34). */
const STAGE = 172;
const RAYS_SIZE = STAGE + 68;
const RAYS_CENTRE = RAYS_SIZE / 2;
const RAY_COUNT = 16;
/** One ray is a 7° wedge; the wedges start every 22.5° (frame: `repeating-conic-gradient`). */
const RAY_WIDTH_DEG = 7;
const RAY_STEP_DEG = 22.5;
/** The ray's gold at its strongest, 34%, solid out to 18% of the frame's mask and gone by 68% (`.rw-rays` mask). */
const RAY_OPACITY = 0.34;
/** The mask in units of the box's half-size: 18% and 68% of the corner distance (√2 × half-size). */
const MASK_SOLID = 0.18 * Math.SQRT2;
const MASK_CLEAR = 0.68 * Math.SQRT2;
const RAY_GRADIENT_ID = 'rw-ray-gradient';
const GLOW_GRADIENT_ID = 'rw-glow-gradient';

function polar(angleDeg: number, radius: number): { x: number; y: number } {
  const angle = (angleDeg * Math.PI) / 180;
  return { x: RAYS_CENTRE + radius * Math.sin(angle), y: RAYS_CENTRE - radius * Math.cos(angle) };
}

/** One 7° wedge from the centre out past the box's corners, as an SVG path. */
function wedgePath(startDeg: number): string {
  const reach = RAYS_CENTRE * Math.SQRT2;
  const from = polar(startDeg, reach);
  const to = polar(startDeg + RAY_WIDTH_DEG, reach);
  return `M ${RAYS_CENTRE} ${RAYS_CENTRE} L ${from.x} ${from.y} L ${to.x} ${to.y} Z`;
}

const WEDGES = Array.from({ length: RAY_COUNT }, (_, index) => wedgePath(index * RAY_STEP_DEG));

/**
 * The celebration's light behind the medal (screens/frames/rewards, BadgeEarnedSheet): a soft gold glow, a slow ray burst
 * that turns, gold sparkles and one confetti fall in the brand colours. The glow and the rays fade in for everyone. The rays
 * turn once every 24 s (`raySpinTiming`); under Reduce Motion they stay where they are, and the confetti does not fall; the
 * sparkles stay still. Every part is decorative, so the card's title speaks for it. Unmounting stops every animation.
 */
export function CelebrationBurst({ testID }: { testID?: string }) {
  const { colors } = useTheme();
  const reduceMotion = useReducedMotion() ?? false;
  const glow = useSharedValue(0);
  const rays = useSharedValue(0);
  const turn = useSharedValue(0);

  useEffect(() => {
    glow.value = withTiming(1, timing('slow'));
    rays.value = withTiming(1, timing('slow'));
    if (!reduceMotion) {
      turn.value = withRepeat(withTiming(360, raySpinTiming()), -1, false);
    }
    return () => {
      cancelAnimation(glow);
      cancelAnimation(rays);
      cancelAnimation(turn);
    };
  }, [glow, rays, reduceMotion, turn]);

  const glowStyle = useAnimatedStyle(() => ({ opacity: glow.value }));
  const raysStyle = useAnimatedStyle(() => ({
    opacity: rays.value,
    transform: [{ rotate: `${turn.value}deg` }],
  }));

  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" pointerEvents="none" style={StyleSheet.absoluteFill} testID={testID}>
      <Animated.View style={[{ height: STAGE, left: 0, position: 'absolute', top: 0, width: STAGE }, glowStyle]} testID={testID ? `${testID}-glow` : undefined}>
        <Svg height={STAGE} width={STAGE}>
          <Defs>
            <RadialGradient cx={STAGE / 2} cy={STAGE / 2} gradientUnits="userSpaceOnUse" id={GLOW_GRADIENT_ID} r={STAGE / 2}>
              <Stop offset="0" stopColor={colors.highlightGold} stopOpacity={1} />
              <Stop offset="1" stopColor={colors.highlightGold} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Circle cx={STAGE / 2} cy={STAGE / 2} fill={`url(#${GLOW_GRADIENT_ID})`} r={STAGE / 2} />
        </Svg>
      </Animated.View>
      <Animated.View
        style={[
          {
            height: RAYS_SIZE,
            left: -(RAYS_SIZE - STAGE) / 2,
            position: 'absolute',
            top: -(RAYS_SIZE - STAGE) / 2,
            width: RAYS_SIZE,
          },
          raysStyle,
        ]}
        testID={testID ? `${testID}-rays` : undefined}
      >
        <Svg height={RAYS_SIZE} width={RAYS_SIZE}>
          <Defs>
            <RadialGradient
              cx={RAYS_CENTRE}
              cy={RAYS_CENTRE}
              gradientUnits="userSpaceOnUse"
              id={RAY_GRADIENT_ID}
              r={RAYS_CENTRE}
            >
              <Stop offset={0} stopColor={colors.goldBright} stopOpacity={RAY_OPACITY} />
              <Stop offset={MASK_SOLID / Math.SQRT2} stopColor={colors.goldBright} stopOpacity={RAY_OPACITY} />
              <Stop offset={MASK_CLEAR / Math.SQRT2} stopColor={colors.goldBright} stopOpacity={0} />
              <Stop offset={1} stopColor={colors.goldBright} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          {WEDGES.map((d, index) => (
            <Path d={d} fill={`url(#${RAY_GRADIENT_ID})`} key={`ray-${index}`} />
          ))}
        </Svg>
      </Animated.View>
      <View style={{ height: STAGE, left: 0, position: 'absolute', top: 0, width: STAGE }}>
        {SPARKLES.map((sparkle, index) => (
          <CelebrationSparkle key={`sparkle-${index}`} sparkle={sparkle} testID={testID ? `${testID}-sparkle-${index}` : undefined} />
        ))}
        {reduceMotion
          ? null
          : CONFETTI.map((piece, index) => (
              <CelebrationConfetti key={`confetti-${index}`} piece={piece} testID={testID ? `${testID}-confetti-${index}` : undefined} />
            ))}
      </View>
    </View>
  );
}
