import { useCallback, useSyncExternalStore } from 'react';

import { storage } from './mmkv';
import { readViewMode, writeViewMode, type ViewMode } from './view-mode';

/** The grid or list layout saved under `key`. Follows every write, so a switch re-renders the list at once. */
export function useViewMode(key: string): [ViewMode, (mode: ViewMode) => void] {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const listener = storage.addOnValueChangedListener((changed) => {
        if (changed === key) {
          onChange();
        }
      });
      return () => listener.remove();
    },
    [key],
  );
  const read = useCallback(() => readViewMode(key), [key]);
  const mode = useSyncExternalStore(subscribe, read, read);
  const setMode = useCallback((next: ViewMode) => writeViewMode(key, next), [key]);
  return [mode, setMode];
}
