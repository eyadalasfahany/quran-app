import { storage, storageKeys } from '@/core/storage/mmkv';

import { isRiwayahTextKey, type InstalledRiwayahText, type RiwayahTextKey } from './types';

/** The installed record of one riwayah's text, or undefined. A malformed or wrong-key record reads as undefined. */
export function getInstalledRiwayahText(key: RiwayahTextKey): InstalledRiwayahText | undefined {
  const raw = storage.getString(storageKeys.riwayahText.installed(key));
  if (raw === undefined) {
    return undefined;
  }
  try {
    const value = JSON.parse(raw) as Partial<InstalledRiwayahText> | null;
    if (
      value === null ||
      typeof value !== 'object' ||
      typeof value.key !== 'string' ||
      !isRiwayahTextKey(value.key) ||
      value.key !== key ||
      typeof value.resourceId !== 'number' ||
      typeof value.version !== 'number' ||
      typeof value.sha256 !== 'string' ||
      typeof value.sizeBytes !== 'number' ||
      typeof value.installedAt !== 'number'
    ) {
      return undefined;
    }
    return value as InstalledRiwayahText;
  } catch {
    return undefined;
  }
}

export function setInstalledRiwayahText(record: InstalledRiwayahText): void {
  storage.set(storageKeys.riwayahText.installed(record.key), JSON.stringify(record));
}

export function clearInstalledRiwayahText(key: RiwayahTextKey): void {
  storage.remove(storageKeys.riwayahText.installed(key));
}
