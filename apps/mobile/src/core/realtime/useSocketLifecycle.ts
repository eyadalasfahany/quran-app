import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';

import { useOnline } from '@/core/network/useOnline';

import type { SocketClient } from './socket-types';

/**
 * Keeps a socket fresh: dials again when the app returns from the background, or when the network comes back. A brief
 * `inactive` (Notification Centre, a system alert) redials only a socket that is already down.
 * While the app is in the background a network that comes back dials nothing: the return does.
 * It reuses the app's network watch (`useOnline`), so it adds no listener of its own.
 */
export function useSocketLifecycle(client: SocketClient | null): void {
  const online = useOnline();
  const wasOnline = useRef(online);
  const wentToBackground = useRef(false);

  useEffect(() => {
    if (client === null) {
      return undefined;
    }
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'background') {
        wentToBackground.current = true;
        return;
      }
      if (state !== 'active') {
        return;
      }
      // After the background the socket is probably stale. After `inactive` alone (Notification Centre, Control Center,
      // a system alert) it is not, so only a socket that is already down is dialled again.
      const current = client.getState();
      if (wentToBackground.current || current === 'waiting' || current === 'failed') {
        client.reconnectNow();
      }
      wentToBackground.current = false;
    });
    return () => {
      subscription.remove();
    };
  }, [client]);

  useEffect(() => {
    const previous = wasOnline.current;
    wasOnline.current = online;
    if (client !== null && online && !previous && !wentToBackground.current) {
      client.reconnectNow();
    }
  }, [client, online]);
}
