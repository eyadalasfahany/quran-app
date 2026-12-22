import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Pressable, View } from 'react-native';
import Animated, {
  type SharedValue,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { useTheme } from '@/core/theme';
import { timing } from '@/core/theme/motion';

import { UiText } from './UiText';

/** Fades the bar in over the fast timing (motion.ts). Called from an effect, so the shared value is set outside render. */
function fadeIn(opacity: SharedValue<number>) {
  opacity.value = withTiming(1, timing('fast'));
}

/** How long the bar stays: 6 seconds, or 30 while a screen reader is on (so there is time to hear it and act). */
export const UNDO_BAR_MS = 6000;
export const UNDO_BAR_SCREEN_READER_MS = 30000;

/**
 * A short notice at the bottom of a screen with one action («تراجع»), as the «مصحفي» bookmarks frame draws it: an ink
 * bar with page-coloured text, 16 pt radius, 48 pt minimum height. It is announced once, politely, and leaves by itself
 * (`onExpire`). The action is a 44 pt text button. It sits in the screen's bottom area, above the tab bar, through `bottom`.
 * It fills its parent's width, so the screen's gutter is its margin.
 * Unlike the floating notice (top, glass) it never pushes content and fades in only without Reduce Motion.
 */
export function UndoBar({
  message,
  actionLabel,
  onAction,
  onExpire,
  bottom,
  testID = 'undo-bar',
}: {
  message: string;
  actionLabel: string;
  onAction: () => void;
  onExpire: () => void;
  /** Distance from the screen's bottom edge: the tab-bar clearance plus a gap. */
  bottom: number;
  testID?: string;
}) {
  const theme = useTheme();
  const { colors } = theme;
  const reduceMotion = useReducedMotion();
  const [screenReader, setScreenReader] = useState(false);
  const expire = useRef(onExpire);
  const opacity = useSharedValue(reduceMotion ? 1 : 0);
  const style = useAnimatedStyle(() => ({ opacity: opacity.value }));

  useEffect(() => {
    let active = true;
    AccessibilityInfo.isScreenReaderEnabled().then((on) => {
      if (active) {
        setScreenReader(on);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    expire.current = onExpire;
  }, [onExpire]);

  // Fades in once per message, and not at all under Reduce Motion (the value starts at 1 then).
  useEffect(() => {
    if (!reduceMotion) {
      fadeIn(opacity);
    }
  }, [message, opacity, reduceMotion]);

  useEffect(() => {
    AccessibilityInfo.announceForAccessibility(message);
  }, [message]);

  useEffect(() => {
    const timer = setTimeout(() => expire.current(), screenReader ? UNDO_BAR_SCREEN_READER_MS : UNDO_BAR_MS);
    return () => clearTimeout(timer);
  }, [message, screenReader]);

  return (
    <Animated.View
      accessibilityLiveRegion="polite"
      importantForAccessibility="yes"
      style={[
        {
          alignItems: 'center',
          backgroundColor: colors.ink,
          borderRadius: 16,
          bottom,
          flexDirection: 'row',
          gap: theme.space[3],
          justifyContent: 'space-between',
          minHeight: 48,
          paddingHorizontal: 18,
          paddingVertical: 6,
          position: 'absolute',
          start: 0,
          end: 0,
        },
        style,
      ]}
      testID={testID}
    >
      <View style={{ flex: 1, minWidth: 0 }}>
        <UiText style={{ color: colors.surfacePage, fontSize: 14, lineHeight: 20 }} variant="caption">
          {message}
        </UiText>
      </View>
      <Pressable
        accessibilityLabel={actionLabel}
        accessibilityRole="button"
        hitSlop={8}
        onPress={onAction}
        style={{ alignItems: 'center', justifyContent: 'center', minHeight: 44, minWidth: 44 }}
        testID={`${testID}-action`}
      >
        <UiText style={{ color: colors.surfacePage, fontSize: 14, lineHeight: 20, textDecorationLine: 'underline' }} variant="caption" weight={700}>
          {actionLabel}
        </UiText>
      </Pressable>
    </Animated.View>
  );
}
