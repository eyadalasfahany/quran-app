import { Canvas, Path, Skia } from '@shopify/react-native-skia';
import { useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, AppState, View } from 'react-native';
import { Easing, cancelAnimation, useReducedMotion, useSharedValue, withDelay, withTiming, type SharedValue } from 'react-native-reanimated';

import { formatNumber, useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { UiText } from '@/shared/ui/UiText';

import { DANGER_SECONDS, circlePathData, fractionLeft, secondsLeft } from '../copy/timer';

/** The number's size as a share of the ring (plan §4: 42 %). */
const NUMBER_SHARE = 0.42;
const RING_SHARE = 0.07;
const TICK_MS = 250;

/**
 * Each question's announcements, made once per question and step (module level, so a ring that is unmounted and mounted
 * again in the same question, as the pinned copy is, does not say the time twice). Cleared when it grows large.
 */
const announced = new Set<string>();
const ANNOUNCED_LIMIT = 200;

/** Test hook: forgets what was announced. */
export function resetTimerAnnouncements(): void {
  announced.clear();
}

/**
 * The question's countdown. Before the server's start time the ring is full and still and the number is the question's
 * whole seconds. From the start to the close the ring empties from one shared value: one `withTiming` on the UI thread,
 * begun at the start with `withDelay`, so it is never begun early. The number re-reads the clock on a short tick but
 * changes only when the whole second does, so it renders once a second. The last 3 seconds turn it to the danger colour.
 *
 * Under Reduce Motion the ring is drawn too, and it steps once a second (no sweep). It re-reads the clock when the app comes
 * back to the front, because timers stop in the background. `announce` (on by default) lets a screen reader hear the time at
 * the start and at 3 seconds, once each; the pinned copy in the top bar passes false, so only one of them ever speaks.
 * `now` is the server's clock; pass a stable function.
 */
/** Writes a shared value from an effect; kept out of the component so the value is not mutated in its body. */
function assignShared(value: SharedValue<number>, next: number): void {
  value.value = next;
}

export function TimerRing({
  startsAtMs,
  closesAtMs,
  now,
  size = 104,
  spokenLeft,
  announce = true,
  testID = 'timer-ring',
}: {
  startsAtMs: number;
  closesAtMs: number;
  now: () => number;
  /** The ring's diameter in points: 104 on a phone, 132 expanded, 84 in landscape, 72 for a long question or a large text, 56 pinned. */
  size?: number;
  /** The words a screen reader says for the time left: «بقي ٣ ثوانٍ». */
  spokenLeft: (seconds: number) => string;
  /** False for a copy that is not the one the reader should hear (the pinned copy). */
  announce?: boolean;
  testID?: string;
}) {
  const { colors } = useTheme();
  const locale = useLocale();
  const reduceMotion = useReducedMotion() ?? false;
  const nowRef = useRef(now);
  useEffect(() => {
    nowRef.current = now;
  }, [now]);

  /** The time the countdown shows: before the start it is held at the start, so the count is the whole duration. */
  const shownNow = (): number => Math.max(nowRef.current(), startsAtMs);
  const totalSeconds = secondsLeft(closesAtMs, startsAtMs);
  const [seconds, setSeconds] = useState(() => secondsLeft(closesAtMs, Math.max(now(), startsAtMs)));
  const [running, setRunning] = useState(() => now() >= startsAtMs);
  const progress = useSharedValue(fractionLeft(startsAtMs, closesAtMs, Math.max(now(), startsAtMs)));

  // One animation for the whole question. It starts at the server's start, so it stands full until then.
  useEffect(() => {
    if (reduceMotion) {
      return undefined;
    }
    const current = shownNow();
    progress.value = fractionLeft(startsAtMs, closesAtMs, current);
    progress.value = withDelay(
      Math.max(0, startsAtMs - nowRef.current()),
      withTiming(0, { duration: Math.max(0, closesAtMs - current), easing: Easing.linear }),
    );
    return () => {
      cancelAnimation(progress);
    };
    // `shownNow` reads only the refs and the start, so it need not be a dependency.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startsAtMs, closesAtMs, reduceMotion, progress]);

  // The number, and under Reduce Motion the ring's step: both are re-read on a short tick, but state changes only when the
  // whole second does, so this renders once a second. A return from the background is caught by the next tick at once.
  useEffect(() => {
    const tick = () => {
      const current = shownNow();
      const next = secondsLeft(closesAtMs, current);
      setSeconds((previous) => (previous === next ? previous : next));
      setRunning(nowRef.current() >= startsAtMs);
      if (reduceMotion) {
        assignShared(progress, totalSeconds > 0 ? Math.min(1, next / totalSeconds) : 0);
      }
    };
    tick();
    const id = setInterval(tick, TICK_MS);
    const app = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        tick();
      }
    });
    return () => {
      clearInterval(id);
      app.remove();
    };
    // `shownNow` and `totalSeconds` follow from the start, the close and the refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [closesAtMs, startsAtMs, reduceMotion, progress]);

  // The screen reader hears the time at the start and at 3 seconds, once each for this question (see `announced`).
  useEffect(() => {
    if (!announce || !running) {
      return;
    }
    const mark = (step: string) => `${closesAtMs}:${step}`;
    if (!announced.has(mark('start'))) {
      remember(mark('start'));
      AccessibilityInfo.announceForAccessibility(spokenLeft(seconds));
      return;
    }
    if (seconds <= DANGER_SECONDS && !announced.has(mark('danger'))) {
      remember(mark('danger'));
      AccessibilityInfo.announceForAccessibility(spokenLeft(seconds));
    }
  }, [seconds, running, closesAtMs, spokenLeft, announce]);

  const stroke = Math.max(6, Math.round(size * RING_SHARE));
  const radius = (size - stroke) / 2;
  const track = useMemo(() => Skia.Path.MakeFromSVGString(circlePathData(size / 2, radius)), [size, radius]);
  const danger = seconds <= DANGER_SECONDS;
  const ink = danger ? colors.danger : colors.ink;
  const numberSize = Math.round(size * NUMBER_SHARE);

  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ alignItems: 'center', height: size, justifyContent: 'center', width: size }}
      testID={testID}
    >
      {track ? (
        <View pointerEvents="none" style={{ height: size, position: 'absolute', width: size }} testID={`${testID}-ring`}>
          <Canvas style={{ height: size, width: size }}>
            <Path color={colors.cardStroke} path={track} strokeWidth={stroke} style="stroke" />
            <Path
              color={danger ? colors.danger : colors.goldBright}
              end={progress}
              path={track}
              start={0}
              strokeCap="round"
              strokeWidth={stroke}
              style="stroke"
            />
          </Canvas>
        </View>
      ) : null}
      <UiText
        align="center"
        style={{ color: ink, fontSize: numberSize, lineHeight: Math.round(numberSize * 1.3) }}
        testID={`${testID}-number`}
        variant="displayMd"
      >
        {formatNumber(seconds, locale)}
      </UiText>
    </View>
  );
}

function remember(mark: string): void {
  if (announced.size >= ANNOUNCED_LIMIT) {
    announced.clear();
  }
  announced.add(mark);
}
