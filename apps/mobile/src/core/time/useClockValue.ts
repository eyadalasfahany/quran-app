import { useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

const TICK_MS = 60_000;

function subscribe(onChange: () => void): () => void {
  const timer = setInterval(onChange, TICK_MS);
  const appState = AppState.addEventListener('change', (state) => {
    if (state === 'active') {
      onChange();
    }
  });
  return () => {
    clearInterval(timer);
    appState.remove();
  };
}

/**
 * A value read from the clock (a day key, say), live: checked each minute and when the app returns to the front. It
 * re-renders only when the value changes. Never call `new Date()` in render for this: the React Compiler caches it.
 */
export function useClockValue<T extends string>(read: (now: Date) => T): T {
  const snapshot = () => read(new Date());
  return useSyncExternalStore(subscribe, snapshot, snapshot);
}
