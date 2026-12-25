import { useCallback, useMemo, useSyncExternalStore } from 'react';

import { storage, storageKeys } from '@/core/storage/mmkv';

import { parseMuhasabaSettings, saveMuhasabaSettings, type MuhasabaSettings } from '../data/settings';

function subscribe(onChange: () => void): () => void {
  const listener = storage.addOnValueChangedListener((key) => {
    if (key === storageKeys.muhasaba) {
      onChange();
    }
  });
  return () => listener.remove();
}

const snapshot = () => storage.getString(storageKeys.muhasaba);

/** The saved choices, live: Home, the day, the week and the choices screen change together. */
export function useMuhasabaSettings(): { settings: MuhasabaSettings; update: (next: MuhasabaSettings) => void } {
  const raw = useSyncExternalStore(subscribe, snapshot, snapshot);
  const settings = useMemo(() => parseMuhasabaSettings(raw), [raw]);
  const update = useCallback((next: MuhasabaSettings) => saveMuhasabaSettings(next), []);
  return { settings, update };
}
