import { useEffect } from 'react';
import Animated, {
  cancelAnimation,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';

import { useTheme } from '@/core/theme';
import { confettiFallTiming } from '@/core/theme/motion';

import type { ConfettiPiece } from '../art/celebration-pieces';

// The fall starts this far past the piece's place, in the piece's own offsets (frame: translate × -1.6 and × -0.9).
const START_X = -1.6;
const START_Y = -0.9;

/**
 * One piece of the confetti (screens/frames/rewards, `.rw-confetti i`): it falls once from above and to the side into its
 * place, fading in over the first sixth of the fall. It falls in 1.6 s on the frame's curve, plays once on mount, then stops;
 * unmounting cancels it.
 */
export function CelebrationConfetti({ piece, testID }: { piece: ConfettiPiece; testID?: string }) {
  const { colors } = useTheme();
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.value = withDelay(piece.delay, withTiming(1, confettiFallTiming()));
    return () => {
      cancelAnimation(progress);
    };
  }, [piece.delay, progress]);

  const style = useAnimatedStyle(() => {
    const p = progress.value;
    return {
      opacity: interpolate(p, [0, 0.15, 1], [0, 1, 0.95]),
      transform: [
        { translateX: piece.dx * START_X * (1 - p) },
        { translateY: piece.dy * START_Y * (1 - p) },
        { rotate: `${piece.rotate}deg` },
      ],
    };
  });

  return (
    <Animated.View
      style={[
        {
          backgroundColor: colors[piece.color],
          borderRadius: piece.round ? piece.width / 2 : 2,
          height: piece.height,
          left: piece.left,
          position: 'absolute',
          top: piece.top,
          width: piece.width,
        },
        style,
      ]}
      testID={testID}
    />
  );
}
