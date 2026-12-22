import { useEffect } from 'react';
import { AppState } from 'react-native';

import { requestNewsSync } from '../sync';

/** Syncs the news registration once the app is ready, and again on every return to the foreground (ADR 0134). */
export function useNewsSync(ready: boolean): void {
  useEffect(() => {
    if (!ready) {
      return undefined;
    }
    void requestNewsSync();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        void requestNewsSync();
      }
    });
    return () => {
      subscription.remove();
    };
  }, [ready]);
}
