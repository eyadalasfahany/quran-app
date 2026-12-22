import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';

import { subscribeViews } from '@/features/rewards/state/hub';

/** Milliseconds from `now` to the next local midnight, so the day's numbers roll over on time. */
export function msUntilMidnight(now: number): number {
  const date = new Date(now);
  const next = new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1, 0, 0, 0, 0);
  return next.getTime() - now;
}

/**
 * A counter that changes when the screen comes into focus, when the rewards store publishes a change, and at local
 * midnight. A reader that reads its numbers from it again each time it changes.
 */
export function useReloadKey(): number {
  const [key, setKey] = useState(0);
  const bump = useCallback(() => setKey((value) => value + 1), []);

  useFocusEffect(
    useCallback(() => {
      bump();
    }, [bump]),
  );

  useEffect(() => subscribeViews(bump), [bump]);

  useEffect(() => {
    const handle = setTimeout(bump, msUntilMidnight(Date.now()));
    return () => clearTimeout(handle);
  }, [key, bump]);

  return key;
}
