import { useEffect } from 'react';
import { AppState } from 'react-native';

import { getFiqhStatus } from '../api/fiqh-api';
import { useFiqhStatusStore } from './store';

/** Fetches /fiqh/status on mount and whenever the app becomes active, and updates the store. */
export function useFiqhStatusRefresh(): void {
  const setEnabled = useFiqhStatusStore((s) => s.setEnabled);

  useEffect(() => {
    async function refresh(): Promise<void> {
      const result = await getFiqhStatus();
      // null means offline or error; keep the last value from MMKV.
      if (result !== null) {
        setEnabled(result);
      }
    }

    void refresh();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        void refresh();
      }
    });

    return () => {
      subscription.remove();
    };
  }, [setEnabled]);
}
