import { useEffect } from 'react';
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { SvgXml } from 'react-native-svg';

import { useTheme } from '@/core/theme';
import { sparkleTwinkleTiming } from '@/core/theme/motion';

import { sparkXml } from '../art/streak-glyph';
import type { Sparkle } from '../art/celebration-pieces';

/**
 * One gold sparkle of the celebration (`.rw-sparks b`): after its delay it twinkles up and back in a 1.8 s cycle, ease-in-out,
 * and repeats (frame: rw-twinkle, from 35% and half size to full). Under Reduce Motion it is simply there, at full size,
 * as the frame draws it with no animation. Unmounting cancels it.
 */
export function CelebrationSparkle({ sparkle, testID }: { sparkle: Sparkle; testID?: string }) {
  const { colors } = useTheme();
  const reduceMotion = useReducedMotion() ?? false;
  const level = useSharedValue(reduceMotion ? 1 : 0);

  useEffect(() => {
    if (reduceMotion) {
      return undefined;
    }
    level.value = withDelay(
      sparkle.delay,
      withRepeat(withSequence(withTiming(1, sparkleTwinkleTiming()), withTiming(0, sparkleTwinkleTiming())), -1, false),
    );
    return () => {
      cancelAnimation(level);
    };
  }, [level, reduceMotion, sparkle.delay]);

  const style = useAnimatedStyle(() => ({
    opacity: 0.35 + 0.65 * level.value,
    transform: [{ scale: 0.5 + 0.5 * level.value }],
  }));

  return (
    <Animated.View
      style={[{ height: sparkle.size, left: sparkle.left, position: 'absolute', top: sparkle.top, width: sparkle.size }, style]}
      testID={testID}
    >
      <SvgXml height={sparkle.size} width={sparkle.size} xml={sparkXml(colors.goldBright)} />
    </Animated.View>
  );
}
