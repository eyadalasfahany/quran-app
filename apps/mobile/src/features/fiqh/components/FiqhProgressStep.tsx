// Production fiqh tab (ADR 0107), frame FiqhProgress in screens/frames/fiqh.
import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming, cancelAnimation } from 'react-native-reanimated';

import { pulseTiming } from '@/core/theme/motion';
import { useTheme } from '@/core/theme';
import { UiText, useContrastColors } from '@/shared/ui';

import { FiqhShimmerText } from './FiqhShimmerText';

const DOT = 10;

/**
 * One stage of the run. A finished stage has a filled dot; the current one pulses, unless Reduce Motion is on, in
 * which case it stays still (the step still reads as current through its label and the list's position).
 */
export function FiqhProgressStep({ text, current, testID }: { text: string; current: boolean; testID?: string }) {
  const theme = useTheme();
  const colors = useContrastColors();
  const reduceMotion = useReducedMotion() ?? false;
  const pulse = useSharedValue(1);

  useEffect(() => {
    if (!current || reduceMotion) {
      cancelAnimation(pulse);
      pulse.value = 1;
      return;
    }
    pulse.value = withRepeat(withTiming(0.35, pulseTiming()), -1, true);
    return () => {
      cancelAnimation(pulse);
    };
  }, [current, pulse, reduceMotion]);

  const dotStyle = useAnimatedStyle(() => ({ opacity: pulse.value }));

  return (
    <View accessibilityRole="text" style={{ alignItems: 'center', flexDirection: 'row', gap: theme.space[3] }} testID={testID}>
      <Animated.View
        style={[
          dotStyle,
          {
            backgroundColor: current ? theme.colors.brand : colors.inkMuted,
            borderRadius: DOT / 2,
            height: DOT,
            width: DOT,
          },
        ]}
        testID={testID === undefined ? undefined : `${testID}-dot`}
      />
      <View style={{ flex: 1 }}>
        {current ? (
          // the running step glows: a light band sweeps across it (developer, 6 Dec 2026); still under Reduce Motion
          <FiqhShimmerText
            active
            base={
              <UiText style={{ lineHeight: 24 }} tone={reduceMotion ? 'ink' : 'muted'} variant="subhead" weight={600}>
                {text}
              </UiText>
            }
            bright={
              <UiText style={{ lineHeight: 24 }} tone="ink" variant="subhead" weight={600}>
                {text}
              </UiText>
            }
            testID={testID === undefined ? undefined : `${testID}-shimmer`}
          />
        ) : (
          <UiText style={{ lineHeight: 24 }} tone="muted" variant="subhead" weight={400}>
            {text}
          </UiText>
        )}
      </View>
    </View>
  );
}
