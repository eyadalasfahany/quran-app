import { useCallback, useEffect, useRef } from 'react';
import { AppState } from 'react-native';

import { startNetworkWatch, useNetworkStatus } from '@/core/network/network-state';

import { sendPendingReports } from './send-reports';

/** Runs are at least this far apart, unless the last one stopped for being offline (ADR 0137). */
export const RUN_GAP_MS = 10 * 60_000;

/**
 * Sends the daily usage reports in the background (ADR 0137). It runs once after the first frame, on return to the
 * foreground, and when the phone comes back online. It renders nothing and no tap waits for it.
 */
export function useDailyReports(enabled: boolean): void {
  const lastStart = useRef(Number.NEGATIVE_INFINITY);
  const lastWasOffline = useRef(false);

  const run = useCallback(() => {
    const now = Date.now();
    if (!lastWasOffline.current && now - lastStart.current < RUN_GAP_MS) {
      return;
    }
    lastStart.current = now;
    void sendPendingReports().then((outcome) => {
      lastWasOffline.current = outcome === 'offline';
    });
  }, []);

  useEffect(() => {
    if (!enabled) {
      return undefined;
    }
    startNetworkWatch();
    // After the first frame, never on the launch path.
    const timer = setTimeout(run, 0);
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        run();
      }
    });
    return () => {
      clearTimeout(timer);
      subscription.remove();
    };
  }, [enabled, run]);

  const online = useNetworkStatus((state) => state.online);
  const previousOnline = useRef<boolean | null>(null);
  useEffect(() => {
    const was = previousOnline.current;
    previousOnline.current = online;
    if (enabled && was === false && online === true) {
      run();
    }
  }, [enabled, online, run]);
}
