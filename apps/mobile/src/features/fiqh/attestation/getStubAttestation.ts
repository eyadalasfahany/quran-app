import { randomUUID } from 'expo-crypto';
import { Platform } from 'react-native';

import { storage, storageKeys } from '@/core/storage/mmkv';

import type { FiqhDeviceAttestation } from './getFiqhAttestation';

/**
 * The install id: a UUID stored without dashes (32 hex chars, 16 random bytes). Android sends it in the proof and
 * the per-device limit counts it (ADR 0133).
 */
export function getInstallId(): string {
  const key = storageKeys.fiqh.stubInstallId;
  let installId = storage.getString(key);
  if (installId === undefined) {
    installId = randomUUID().replaceAll('-', '');
    storage.set(key, installId);
  }
  return installId;
}

/**
 * The stub attestation, `stub:v1:` + install id: valid for `^stub:v1:[A-Za-z0-9_-]+$`. The server accepts it only
 * while `FIQH_ATTESTATION_ALLOW_STUB` is on (ADR 0133 §7).
 */
export function getStubAttestation(): FiqhDeviceAttestation {
  return {
    platform: Platform.OS === 'ios' ? 'ios' : 'android',
    assertion: `stub:v1:${getInstallId()}`,
  };
}
