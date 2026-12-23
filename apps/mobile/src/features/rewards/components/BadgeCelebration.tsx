import * as Haptics from 'expo-haptics';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { spring, timing } from '@/core/theme';

import type { BadgeArt, BadgeTier } from '../art/badge-images';

import { BadgeMedal } from './BadgeMedal';
import { CelebrationBurst } from './CelebrationBurst';

/** The stage and the medal in it, as the frame draws them: a 172 pt stage, a 132 pt sculpture. */
const STAGE = 172;
const MEDAL = 132;
/** The medal starts at 60% and pops to full size. */
const POP_FROM = 0.6;

/**
 * The medal's celebration (screens/frames/rewards, BadgeEarnedSheet `.rw-celebrate`): the sculpture pops in over the
 * burst, and one success haptic goes with it. It is decorative (the sheet's title is what is announced), so the medal has
 * no label. Reduce Motion: the medal is simply there, and the burst keeps only its glow. The haptic stays.
 */
export function BadgeCelebration({ art, tier, testID }: { art: BadgeArt; tier: BadgeTier; testID?: string }) {
  const reduceMotion = useReducedMotion() ?? false;
  const scale = useSharedValue(reduceMotion ? 1 : POP_FROM);
  const opacity = useSharedValue(reduceMotion ? 1 : 0);

  useEffect(() => {
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
  }, []);

  useEffect(() => {
    if (reduceMotion) {
      return undefined;
    }
    scale.value = withSpring(1, spring());
    opacity.value = withTiming(1, timing('slow'));
    return () => {
      cancelAnimation(scale);
      cancelAnimation(opacity);
    };
  }, [opacity, reduceMotion, scale]);

  const medalStyle = useAnimatedStyle(() => ({ opacity: opacity.value, transform: [{ scale: scale.value }] }));

  return (
    <View style={{ height: STAGE, width: STAGE }} testID={testID}>
      <CelebrationBurst testID={testID ? `${testID}-burst` : undefined} />
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}>
        <Animated.View style={medalStyle} testID={testID ? `${testID}-medal` : undefined}>
          <BadgeMedal art={art} size={MEDAL} state="earned" tier={tier} />
        </Animated.View>
      </View>
    </View>
  );
}
