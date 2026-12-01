import { useEffect, useState, type ReactNode } from 'react';
import Animated, {
  LayoutAnimationConfig,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { spring } from '@/core/theme/motion';

/**
 * The Mushaf controls' show and hide (ADR 0104): the same spring both ways, out of the `edge` it sits on by `distance`.
 * Glass is moved, never faded. While hidden the content takes no touches and is hidden from accessibility, and it stays
 * mounted until the hide has landed. Reduce Motion: it shows and hides at once.
 */
export function MushafControlsSlide({
  hidden,
  edge,
  distance,
  children,
  testID,
}: {
  hidden: boolean;
  edge: 'top' | 'bottom';
  /** How far the content travels to leave the screen: its own height plus its gap from the edge. */
  distance: number;
  children: ReactNode;
  testID?: string;
}) {
  const reduceMotion = useReducedMotion();
  const away = edge === 'top' ? -distance : distance;
  const target = hidden ? away : 0;
  const offset = useSharedValue(target);
  const [mounted, setMounted] = useState(!hidden);
  // Shown: mounted at once. Hidden under Reduce Motion: gone at once. Otherwise the hide's spring unmounts it.
  if (!hidden && !mounted) {
    setMounted(true);
  } else if (hidden && mounted && reduceMotion) {
    setMounted(false);
  }

  useEffect(() => {
    if (reduceMotion) {
      offset.value = target;
      return;
    }
    offset.value = withSpring(target, spring(), (finished) => {
      if (finished && hidden) {
        scheduleOnRN(setMounted, false);
      }
    });
  }, [hidden, offset, reduceMotion, target]);

  const style = useAnimatedStyle(() => ({ transform: [{ translateY: offset.value }] }), [offset]);

  if (!mounted) {
    return null;
  }
  return (
    <Animated.View
      accessibilityElementsHidden={hidden}
      importantForAccessibility={hidden ? 'no-hide-descendants' : 'auto'}
      pointerEvents={hidden ? 'none' : 'box-none'}
      style={style}
      testID={testID}
    >
      {/* The slide is the only motion: the content's own entering and exiting animations stay still. */}
      <LayoutAnimationConfig skipEntering skipExiting>
        {children}
      </LayoutAnimationConfig>
    </Animated.View>
  );
}
