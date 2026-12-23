import { create } from 'zustand';

import { storage, storageKeys } from '@/core/storage/mmkv';

type FiqhStatusStore = {
  /** Whether the fiqh tab should be shown (from last answer of GET /fiqh/status). */
  enabled: boolean;
  /** Updates the status and persists it to MMKV. */
  setEnabled: (enabled: boolean) => void;
};

export const useFiqhStatusStore = create<FiqhStatusStore>((set) => ({
  enabled: storage.getBoolean(storageKeys.fiqh.enabled) ?? false,
  setEnabled: (enabled) => {
    storage.set(storageKeys.fiqh.enabled, enabled);
    set({ enabled });
  },
}));
