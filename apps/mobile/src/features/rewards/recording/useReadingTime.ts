import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect } from 'react';
import { AppState } from 'react-native';

import { flushActivity } from './buffer';
import { readingTime, type ReadingTimeTracker } from './reading-time';

/**
 * Runs the reading-time tracker while the calling screen is focused and the app is active. Losing either stops it, and
 * unmounting stops it. The page and scroll calls of the reader are the signs of life (`page-turns.ts`).
 */
export function useReadingTime(tracker: ReadingTimeTracker = readingTime): void {
  useFocusEffect(
    useCallback(() => {
      tracker.setFocused(true);
      return () => tracker.setFocused(false);
    }, [tracker]),
  );

  useEffect(() => {
    // At launch the state can be unknown for a moment: only a known background or inactive state stops the time.
    tracker.setActive(AppState.currentState !== 'background' && AppState.currentState !== 'inactive');
    const subscription = AppState.addEventListener('change', (state) => {
      tracker.setActive(state === 'active');
      if (state !== 'active') {
        flushActivity();
      }
    });
    return () => {
      subscription.remove();
      tracker.stop();
    };
  }, [tracker]);
}
