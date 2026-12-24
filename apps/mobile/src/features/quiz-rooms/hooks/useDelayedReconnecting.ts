import { useEffect, useState } from 'react';

import type { Connection } from '../data/room-session';

/** The pause before the reconnecting pill shows: the first connection always starts «reconnecting» (ours: 1.5 s). */
export const RECONNECT_SHOW_MS = 1_500;

/**
 * True once the connection has been down for `RECONNECT_SHOW_MS`, and false again the moment it is back online. Nothing runs
 * while the connection is online.
 */
export function useDelayedReconnecting(connection: Connection): boolean {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    if (connection === 'online') {
      return undefined;
    }
    const id = setTimeout(() => setShown(true), RECONNECT_SHOW_MS);
    return () => {
      clearTimeout(id);
    };
  }, [connection]);
  return shown && connection !== 'online';
}
