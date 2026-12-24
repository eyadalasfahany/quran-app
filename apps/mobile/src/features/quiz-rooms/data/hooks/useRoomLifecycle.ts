import { useEffect } from 'react';
import { AppState } from 'react-native';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';

import { useSocketLifecycle } from '@/core/realtime';

import { getRoomSession } from '../instance';
import { useRoom } from './useRoom';

const KEEP_AWAKE_TAG = 'quiz-room';

/**
 * Keeps the room's socket fresh (foreground, network) and the screen on from the lobby to the results: a locked phone
 * drops the socket. Leaving the app tells the room at once, so the others see «غير متصل» and nobody starts without this player
 * (developer, 24 Dec 2026); a brief `inactive` (Notification Centre, an alert) does not. Mounted by the room screens only, so nothing runs outside a room.
 */
export function useRoomLifecycle(): void {
  const socket = useRoom((state) => state.socket);
  const inRoom = useRoom((state) => state.phase === 'in');
  useSocketLifecycle(socket);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'background') {
        getRoomSession().pause();
      } else if (state === 'active') {
        getRoomSession().resume();
      }
    });
    return () => {
      subscription.remove();
    };
  }, []);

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
