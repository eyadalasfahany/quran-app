import { useEffect, useState } from 'react';

import { getRoomSession } from '../instance';

/**
 * Whole seconds until a server time, counted on the server's clock. It changes exactly when the second does, and nothing
 * runs when the target is null. The value is state, never read from the clock while rendering: the React Compiler would
 * cache such a read and the count would stand still.
 */
export function useSecondsLeft(targetServerMs: number | null): number | null {
  const [shown, setShown] = useState<{ target: number | null; seconds: number | null }>(() => ({
    target: targetServerMs,
    seconds: secondsTo(targetServerMs),
  }));

  // A new target shows its own seconds at once, not the old one's.
  if (shown.target !== targetServerMs) {
    setShown({ target: targetServerMs, seconds: secondsTo(targetServerMs) });
  }

  useEffect(() => {
    if (targetServerMs === null) {
      return undefined;
    }
    let timer: ReturnType<typeof setTimeout> | null = null;
    const tick = () => {
      const left = targetServerMs - getRoomSession().serverNow();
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
  }, [targetServerMs]);

  return shown.seconds;
}

function secondsTo(targetServerMs: number | null): number | null {
  if (targetServerMs === null) {
    return null;
  }
  return Math.max(0, Math.ceil((targetServerMs - getRoomSession().serverNow()) / 1000));
}
