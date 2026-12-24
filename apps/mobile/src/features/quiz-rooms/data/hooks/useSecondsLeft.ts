import { useEffect, useState } from 'react';

/**
 * Whole seconds until a server time, counted on the server's clock. It changes exactly when the second does, and nothing
 * runs when the target is null. `now` is the clock of the session the target came from (a room or a challenge); pass a stable
 * function. The value is state, never read from the clock while rendering: the React Compiler would
 * cache such a read and the count would stand still.
 */
export function useSecondsLeft(targetServerMs: number | null, now: () => number): number | null {
  const [shown, setShown] = useState<{ target: number | null; seconds: number | null }>(() => ({
    target: targetServerMs,
    seconds: secondsTo(targetServerMs, now),
  }));

  // A new target shows its own seconds at once, not the old one's.
  if (shown.target !== targetServerMs) {
    setShown({ target: targetServerMs, seconds: secondsTo(targetServerMs, now) });
  }

  useEffect(() => {
    if (targetServerMs === null) {
      return undefined;
    }
    let timer: ReturnType<typeof setTimeout> | null = null;
    const tick = () => {
      const left = targetServerMs - now();
      setShown({ target: targetServerMs, seconds: Math.max(0, Math.ceil(left / 1000)) });
      if (left > 0) {
        timer = setTimeout(tick, left % 1000 || 1000);
      }
    };
    tick();
    return () => {
      if (timer !== null) {
        clearTimeout(timer);
      }
    };
  }, [targetServerMs, now]);

  return shown.seconds;
}

function secondsTo(targetServerMs: number | null, now: () => number): number | null {
  if (targetServerMs === null) {
    return null;
  }
  return Math.max(0, Math.ceil((targetServerMs - now()) / 1000));
}
