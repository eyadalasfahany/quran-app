// Stub device attestation for the fiqh preview (ADR 0108). Not synced; stored in MMKV only.
import { randomUUID } from 'expo-crypto';
import { Platform } from 'react-native';

import { storage, storageKeys } from '@/core/storage/mmkv';

export type FiqhDeviceAttestation = {
  platform: 'ios' | 'android';
  assertion: string;
};

/**
 * Returns the stub attestation Laravel accepts when `FIQH_ATTESTATION_ALLOW_STUB` is on.
 * The install id is a UUID stored without dashes (32 hex chars, 16 random bytes), sent as
 * `stub:v1:` + id — valid for `^stub:v1:[A-Za-z0-9_-]+$` and equivalent to base64url-encoded entropy.
 */
export function getFiqhAttestation(): FiqhDeviceAttestation {
  const key = storageKeys.fiqh.stubInstallId;
  let installId = storage.getString(key);
  if (installId === undefined) {
    installId = randomUUID().replaceAll('-', '');
    storage.set(key, installId);
  }

  return {
    platform: Platform.OS === 'ios' ? 'ios' : 'android',
    assertion: `stub:v1:${installId}`,
  };
}