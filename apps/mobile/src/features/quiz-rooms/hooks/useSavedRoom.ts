import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { getRoomSession } from '../data/instance';
import type { Room } from '../data/types';

/**
 * The room this phone still has a place in, asked for each time the screen comes into view, so a room left or closed
 * elsewhere goes away. Null while it is not known, when there is none, and when there is no connection.
 */
export function useSavedRoom(): { room: Room | null; forget: () => void } {
  const [room, setRoom] = useState<Room | null>(null);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      void getRoomSession()
        .peekSaved()
        .then((saved) => {
          if (active) {
            setRoom(saved === null || saved === 'offline' ? null : saved);
          }
        });
      return () => {
        active = false;
      };
    }, []),
  );

  return { room, forget: useCallback(() => setRoom(null), []) };
}
