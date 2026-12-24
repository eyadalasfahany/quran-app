import { useEffect } from 'react';
import { AppState } from 'react-native';

import { holdQuizSounds, playQuizSound } from './quiz-sounds';

/** The clock is heard in this many last seconds of a question (developer, 24 Dec 2026). */
export const SOUND_SECONDS = 5;
/** A tone that is later than this is skipped: a phone that wakes up must not play the ones it slept through. */
const LATE_MS = 400;

/**
 * One tone at 5, 4, 3 and 2 seconds left and a higher one at 1, on the server's clock, so phones side by side sound together.
 * `open` is false once the question has closed or been revealed: nothing sounds after that. `now` must be a stable function.
 */
export function useCountdownSound({ closesAtMs, open, now }: { closesAtMs: number; open: boolean; now: () => number }): void {
  useEffect(() => holdQuizSounds(), []);

  useEffect(() => {
    if (!open) {
      return undefined;
    }
    let timer: ReturnType<typeof setTimeout> | null = null;
    const arm = (seconds: number) => {
      if (seconds < 1) {
        return;
      }
      const dueAt = closesAtMs - seconds * 1000;
      timer = setTimeout(
        () => {
          if (AppState.currentState !== 'background' && now() - dueAt <= LATE_MS) {
            void playQuizSound(seconds === 1 ? 'tickLast' : 'tick');
          }
          arm(seconds - 1);
        },
        Math.max(0, dueAt - now()),
      );
    };
    arm(SOUND_SECONDS);
    return () => {
      if (timer !== null) {
        clearTimeout(timer);
      }
    };
  }, [closesAtMs, open, now]);
}
