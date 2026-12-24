import { storage } from './mmkv';

export type ViewMode = 'grid' | 'list';

/** The saved layout under `key`; grid when nothing is saved. */
export function readViewMode(key: string): ViewMode {
  return storage.getString(key) === 'list' ? 'list' : 'grid';
}

export function writeViewMode(key: string, mode: ViewMode): void {
  storage.set(key, mode);
}
