import { useSyncExternalStore } from 'react';

// The change hub of the ticks: every write bumps it, so Home, the day and the week read again. It holds no data.
const listeners = new Set<() => void>();
let version = 0;

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Called after each write and after «مسح البيانات». */
export function notifyMuhasaba(): void {
  version += 1;
  for (const listener of [...listeners]) {
    listener();
  }
}

/** A counter that changes when the ticks may have changed. */
export function useMuhasabaVersion(): number {
  return useSyncExternalStore(subscribe, () => version, () => 0);
}
