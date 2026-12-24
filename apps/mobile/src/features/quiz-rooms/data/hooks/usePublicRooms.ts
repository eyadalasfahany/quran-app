import { useCallback, useEffect, useState } from 'react';
import { AppState, type AppStateStatus } from 'react-native';

import { isAbortError } from '@/core/api';

import { listPublicRooms } from '../api';
import { RoomError } from '../room-error';
import type { RoomFailure, RoomPreview } from '../types';
import { isPublicRoomsLive, PUBLIC_ROOMS_POLL_MS, startingAppState } from './public-rooms-polling';

export type PublicRoomsState = {
  rooms: RoomPreview[];
  status: 'loading' | 'ready' | 'error';
  failure: RoomFailure | null;
  refresh: () => void;
};

/** Lists the public rooms. Nothing asks the server unless `focused` is true and the app is in front. */
export function usePublicRooms(focused: boolean): PublicRoomsState {
  const [rooms, setRooms] = useState<RoomPreview[]>([]);
  const [status, setStatus] = useState<PublicRoomsState['status']>('loading');
  const [failure, setFailure] = useState<RoomFailure | null>(null);
  const [appState, setAppState] = useState<AppStateStatus>(() => startingAppState(AppState.currentState));
  const [tick, setTick] = useState(0);
  const live = isPublicRoomsLive(focused, appState);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', setAppState);
    return () => {
      subscription.remove();
    };
  }, []);

  useEffect(() => {
    if (!live) {
      return undefined;
    }
    const controller = new AbortController();
    const load = () => {
      listPublicRooms(controller.signal)
        .then((list) => {
          setRooms(list);
          setStatus('ready');
          setFailure(null);
        })
        .catch((error: unknown) => {
          if (isAbortError(error)) {
            return;
          }
          setStatus('error');
          setFailure(error instanceof RoomError ? error.failure : 'unknown');
        });
    };
    load();
    const timer = setInterval(load, PUBLIC_ROOMS_POLL_MS);
    return () => {
      clearInterval(timer);
      controller.abort();
    };
  }, [live, tick]);

  const refresh = useCallback(() => {
    setTick((value) => value + 1);
  }, []);

  return { rooms, status, failure, refresh };
}
