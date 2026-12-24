import { useEffect } from 'react';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';

import { useSocketLifecycle } from '@/core/realtime';

import { useRoom } from './useRoom';

const KEEP_AWAKE_TAG = 'quiz-room';

/**
 * Keeps the room's socket fresh (foreground, network) and the screen on from the lobby to the results: a locked phone
 * drops the socket. Mounted by the room screens only, so nothing runs outside a room.
 */
export function useRoomLifecycle(): void {
  const socket = useRoom((state) => state.socket);
  const inRoom = useRoom((state) => state.phase === 'in');
  useSocketLifecycle(socket);

  useEffect(() => {
    if (!inRoom) {
      return undefined;
    }
    void activateKeepAwakeAsync(KEEP_AWAKE_TAG).catch(() => undefined);
    return () => {
      void deactivateKeepAwake(KEEP_AWAKE_TAG).catch(() => undefined);
    };
  }, [inRoom]);
}
