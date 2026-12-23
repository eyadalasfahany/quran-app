import { duration, easing, spring as springToken, type DurationToken } from '@quran/design-tokens';
import {
  Easing,
  FadeIn,
  FadeOut,
  SlideInDown,
  SlideOutDown,
  useReducedMotion,
  ZoomIn,
  type WithSpringConfig,
  type WithTimingConfig,
} from 'react-native-reanimated';

const [x1, y1, x2, y2] = easing.easeOut;
export const easeOut = Easing.bezier(x1, y1, x2, y2);
const [ex1, ey1, ex2, ey2] = easing.easeInOut;
export const easeInOut = Easing.bezier(ex1, ey1, ex2, ey2);

/**
 * The pace of the fiqh answer's word-by-word reveal (FiqhRevealText): one step every 22 ms, about 45 words a second
 * (developer, 22 Dec 2026: «a little faster»; it was 33 ms).
 * It only paces text the device already holds in full; no text arrives word by word from the server.
 */
export const REVEAL_STEP_MS = 22;

/** One sweep of the shimmer across a waiting step's text (developer, 6 Dec 2026: the AI-style «thinking» sweep). */
export const SHIMMER_SWEEP_MS = 1600;

/** The delay between staggered list rows, and the most rows that wait (a long list does not wait for its last row). */
export const STAGGER_STEP_MS = 40;
export const STAGGER_MAX_STEPS = 8;

/**
 * A list row's fade-in on its first mount: row `index` waits `index` steps, capped. Reduce Motion: a plain fade, no delay.
 * Used as an Animated view's `entering` prop, so it runs once when the row mounts.
 */
export function staggerFadeIn(index: number, reduceMotion: boolean) {
  const steps = reduceMotion ? 0 : Math.min(Math.max(index, 0), STAGGER_MAX_STEPS);
  return FadeIn.delay(steps * STAGGER_STEP_MS)
    .duration(duration.standard)
    .easing(easeOut);
}

/**
 * A scale-in for a finished state (the completion screen): the content grows in and fades in. Reduce Motion: a plain
 * fade, with no scale.
 */
export function useScaleIn() {
  const reduceMotion = useReducedMotion();
  if (reduceMotion) {
    return FadeIn.duration(duration.slow).easing(easeOut);
  }
  return ZoomIn.springify(springToken.duration).dampingRatio(springToken.dampingRatio);
}

// Opacity, color and stroke drawing only: `withTiming(opacity, timing('fast'))`.
export function timing(speed: DurationToken): WithTimingConfig {
  return { duration: duration[speed], easing: easeOut };
}

// One loading-skeleton pulse, each way: `withRepeat(withTiming(0.55, pulseTiming()), -1, true)`.
export function pulseTiming(): WithTimingConfig {
  return { duration: duration.pulse, easing: easeInOut };
}

/** The badge celebration's ray burst turns 360° in 24 s, linear, forever (screens/screens.css `.rw-rays`, rw-spin). */
export const RAY_SPIN_MS = 24_000;

// Reduce Motion: the rays do not turn at all; the caller stops the animation instead of using this.
// `withRepeat(withTiming(360, raySpinTiming()), -1)` turns them once every RAY_SPIN_MS.
export function raySpinTiming(): WithTimingConfig {
  return { duration: RAY_SPIN_MS, easing: Easing.linear };
}

/** The badge celebration's confetti falls once in 1.6 s on cubic-bezier(.2, .7, .4, 1) (`.rw-confetti i`, rw-fall). */
export const CONFETTI_FALL_MS = 1_600;
const confettiEasing = Easing.bezier(0.2, 0.7, 0.4, 1);

// One piece's fall: `withDelay(piece.delay, withTiming(1, confettiFallTiming()))`. It plays once and stops.
export function confettiFallTiming(): WithTimingConfig {
  return { duration: CONFETTI_FALL_MS, easing: confettiEasing };
}

/** A sparkle twinkles in a 1.8 s cycle, ease-in-out, and repeats (`.rw-sparks b`, rw-twinkle). */
export const TWINKLE_CYCLE_MS = 1_800;

// One way of the twinkle (up, or back down): half the cycle. `withRepeat(withSequence(up, down), -1)` makes the cycle.
export function sparkleTwinkleTiming(): WithTimingConfig {
  return { duration: TWINKLE_CYCLE_MS / 2, easing: easeInOut };
}

// Position and size: `withSpring(y, spring())`, including the release after a drag.
// Reanimated's default ReduceMotion.System makes it jump when Reduce Motion is on.
export function spring(): WithSpringConfig {
  return { dampingRatio: springToken.dampingRatio, duration: springToken.duration };
}

// Custom overlays that slide up from the bottom edge. Sheets, the full player and the tab bar
// are native components with system motion and never use this.
// With Reduce Motion on, the slide becomes a fade. Glass views never use it either:
// they switch glass style instead of fading.
export function useSlideUp() {
  const reduceMotion = useReducedMotion();
  if (reduceMotion) {
    return {
      entering: FadeIn.duration(duration.slow).easing(easeOut),
      exiting: FadeOut.duration(duration.slow).easing(easeOut),
    };
  }
  return {
    entering: SlideInDown.springify(springToken.duration).dampingRatio(springToken.dampingRatio),
    exiting: SlideOutDown.springify(springToken.duration).dampingRatio(springToken.dampingRatio),
  };
}

/**
 * A notice that appears and dissolves (ADR 0062): an opacity fade both ways, `duration.standard`. It never moves, so
 * Reduce Motion needs no other branch.
 */
export function useDissolve() {
  return {
    entering: FadeIn.duration(duration.standard).easing(easeOut),
    exiting: FadeOut.duration(duration.standard).easing(easeOut),
  };
}
