import { duration } from '@quran/design-tokens';
import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';

import { formatNumber, useLocale } from '@/core/i18n';
import { spring, useTheme } from '@/core/theme';
import { GlassSurface, UiText } from '@/shared/ui';

import type { DivisionStart } from '../data/page-place';

/** How long the toast stays fully visible before it starts leaving. */
export const DIVISION_TOAST_HOLD_MS = duration.pulse + duration.slow;

/** Gap above the rest position while closed (pt), plus measured height. */
const SLIDE_GAP = 16;

/**
 * Top toast when the reader crosses into a new juz / hizb / rub (ADR 0085 motion:
 * spring down and up, glass never fades). Reduce Motion: snap in, then onDone after the hold.
 */
export function DivisionStartToast({
  onDone,
  start,
  topInset,
  testID = 'division-start-toast',
}: {
  onDone: () => void;
  start: DivisionStart;
  /** Safe-area top; the toast sits just below it. */
  topInset: number;
  testID?: string;
}) {
  const { t } = useTranslation();
  const locale = useLocale();
  const theme = useTheme();
  const reduceMotion = useReducedMotion();
  // 0 = above the screen / gone, 1 = settled under the status bar.
  const progress = useSharedValue(reduceMotion ? 1 : 0);
  const travel = useSharedValue(SLIDE_GAP);
  const onDoneRef = useRef(onDone);
  const label = t(`reader.divisionStart.${start.kind}`, { n: formatNumber(start.n, locale) });
  const toastKey = `${start.kind}:${start.n}`;

  useEffect(() => {
    onDoneRef.current = onDone;
  }, [onDone]);

  useEffect(() => {
    const leave = () => {
      onDoneRef.current();
    };

    if (reduceMotion) {
      progress.value = 1;
      const timer = setTimeout(leave, DIVISION_TOAST_HOLD_MS);
      return () => clearTimeout(timer);
    }

    progress.value = 0;
    progress.value = withSpring(1, spring());
    const timer = setTimeout(() => {
      progress.value = withSpring(0, spring(), (finished) => {
        if (finished) {
          runOnJS(leave)();
        }
      });
    }, DIVISION_TOAST_HOLD_MS);
    return () => clearTimeout(timer);
  }, [progress, reduceMotion, toastKey]);

  const slideStyle = useAnimatedStyle(
    () => ({
      transform: [{ translateY: (progress.value - 1) * travel.value }],
    }),
    [progress, travel],
  );

  return (
    <View
      pointerEvents="none"
      style={{
        alignItems: 'center',
        left: 0,
        paddingHorizontal: theme.space[4],
        position: 'absolute',
        right: 0,
        top: topInset + theme.space[3],
        zIndex: 30,
      }}
      testID={`${testID}-slot`}
    >
      <Animated.View
        accessibilityLiveRegion="polite"
        onLayout={(event) => {
          travel.value = event.nativeEvent.layout.height + SLIDE_GAP;
        }}
        style={slideStyle}
        testID={testID}
      >
        <GlassSurface radius="pill" testID={`${testID}-surface`}>
          <View
            accessibilityLabel={label}
            accessibilityRole="text"
            style={{
              alignItems: 'center',
              justifyContent: 'center',
              minHeight: theme.size.touchTarget,
              paddingHorizontal: theme.space[5],
            }}
          >
            <UiText scale="bar" variant="subhead" weight={600}>
              {label}
            </UiText>
          </View>
        </GlassSurface>
      </Animated.View>
    </View>
  );
}
