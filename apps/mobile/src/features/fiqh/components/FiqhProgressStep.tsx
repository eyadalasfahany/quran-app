// Dev preview, design pending approval (ADR 0106, frames in screens/frames/fiqh).
import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming, cancelAnimation } from 'react-native-reanimated';

import { pulseTiming } from '@/core/theme/motion';
import { useTheme } from '@/core/theme';
import { UiText, useContrastColors } from '@/shared/ui';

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
      <UiText style={{ flex: 1, lineHeight: 24 }} tone={current ? 'ink' : 'muted'} variant="subhead" weight={current ? 600 : 400}>
        {text}
      </UiText>
    </View>
  );
}
