import { useCallback, useSyncExternalStore } from 'react';

import { storage, storageKeys } from '@/core/storage/mmkv';
import { readAppearance, type Appearance } from '@/core/theme';

/** The saved appearance (system, light, sepia or dark), live: it follows every change to its MMKV key. */
export function useAppearance(): Appearance {
  const subscribe = useCallback((onStoreChange: () => void) => {
    const listener = storage.addOnValueChangedListener((key) => {
      if (key === storageKeys.appearance) {
        onStoreChange();
      }
    });
    return () => {
      listener.remove();
    };
  }, []);

  return useSyncExternalStore(subscribe, readAppearance, readAppearance);
}
