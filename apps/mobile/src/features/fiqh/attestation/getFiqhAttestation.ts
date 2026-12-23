import type { paths } from '@quran/api-contract';
import { CryptoDigestAlgorithm, CryptoEncoding, digestStringAsync } from 'expo-crypto';
import { Platform } from 'react-native';

import { apiPost } from '@/core/api';
import { storage, storageKeys } from '@/core/storage/mmkv';

import { getInstallId, getStubAttestation } from './getStubAttestation';

export type FiqhDeviceAttestation = {
  platform: 'ios' | 'android';
  assertion: string;
};

export type AppIntegrity = typeof import('@expo/app-integrity');

const CHALLENGES_PATH = '/fiqh/attestation/challenges' satisfies keyof paths;
const KEYS_PATH = '/fiqh/attestation/keys' satisfies keyof paths;

/** The proof is given up after this long and the question goes with the stub (ADR 0133). */
const ATTESTATION_TIMEOUT_MS = 10_000;

/** The Google Cloud project linked to the app in Play Console, brave-market-513523-c9 (a public number, not a secret). */
const PLAY_CLOUD_PROJECT_NUMBER = '696732877641';

/** Set when the server refused the real proof again: the rest of the session sends the stub. */
let stubForSession = false;
/** The iOS key registration in flight, so two first questions register one key. */
let iosRegistration: Promise<string> | null = null;
/** The Play integrity provider, prepared once per session. */
let androidPrepared: Promise<void> | null = null;

/**
 * The device proof for one question: `question` is the exact string sent in the body. Never throws and never logs.
 * Falls back to the stub on any failure or after the timeout.
 */
export async function getFiqhAttestation(question: string): Promise<FiqhDeviceAttestation> {
  if (stubForSession) {
    return getStubAttestation();
  }
  let timer: ReturnType<typeof setTimeout> | undefined;
  const giveUp = new Promise<FiqhDeviceAttestation>((resolve) => {
    timer = setTimeout(() => resolve(getStubAttestation()), ATTESTATION_TIMEOUT_MS);
  });
  const proof = proveDevice(question).catch(() => getStubAttestation());
  try {
    return await Promise.race([proof, giveUp]);
  } finally {
    clearTimeout(timer);
  }
}

/** The server refused a real proof: forget the iOS key, so the next proof registers a new one (ADR 0133 §8). */
export function rejectFiqhProof(): void {
  storage.remove(storageKeys.fiqh.attestKeyId);
}

/** The server refused the real proof twice: the stub is sent for the rest of the session (ADR 0133 §7). */
export function keepStubForSession(): void {
  stubForSession = true;
}

async function proveDevice(question: string): Promise<FiqhDeviceAttestation> {
  const integrity = loadAppIntegrity();
  if (integrity === null) {
    return getStubAttestation();
  }
  return Platform.OS === 'ios' ? proveIos(integrity, question) : proveAndroid(integrity, question);
}

/** Loaded lazily: importing the package throws in builds without its native module (Expo Go, older builds). */
export function loadAppIntegrity(): AppIntegrity | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- a top-level import throws without the native module.
    return require('@expo/app-integrity') as AppIntegrity;
  } catch {
    return null;
  }
}

async function proveIos(integrity: AppIntegrity, question: string): Promise<FiqhDeviceAttestation> {
  if (!integrity.isSupported) {
    return getStubAttestation();
  }
  const stored = storage.getString(storageKeys.fiqh.attestKeyId);
  if (stored !== undefined) {
    try {
      return await iosAssertion(integrity, stored, question);
    } catch {
      // A reinstall or a restored backup makes the stored key invalid: register a new one, once.
      storage.remove(storageKeys.fiqh.attestKeyId);
    }
  }
  const keyId = await registerIosKey(integrity);
  return iosAssertion(integrity, keyId, question);
}

async function iosAssertion(integrity: AppIntegrity, keyId: string, question: string): Promise<FiqhDeviceAttestation> {
  const signature = await integrity.generateAssertionAsync(keyId, `fiqh:v1:ios:${keyId}:${question}`);
  return { platform: 'ios', assertion: `appattest:v1:${keyId}:${signature}` };
}

function registerIosKey(integrity: AppIntegrity): Promise<string> {
  iosRegistration ??= registerIosKeyOnce(integrity).finally(() => {
    iosRegistration = null;
  });
  return iosRegistration;
}

async function registerIosKeyOnce(integrity: AppIntegrity): Promise<string> {
  const challenge = await requestAttestationChallenge();
  const keyId = await integrity.generateKeyAsync();
  const attestation = await integrity.attestKeyAsync(keyId, challenge);
  const registered = await apiPost(KEYS_PATH, { key_id: keyId, attestation, challenge });
  if (registered.status !== 204) {
    throw new Error('key refused');
  }
  storage.set(storageKeys.fiqh.attestKeyId, keyId);
  return keyId;
}

/** A one-time challenge from the server, for one App Attest attestation. Throws when it is refused. */
export async function requestAttestationChallenge(): Promise<string> {
  const response = await apiPost(CHALLENGES_PATH, {});
  if (response.status !== 201) {
    throw new Error('challenge refused');
  }
  return readChallenge(response);
}

async function readChallenge(response: Response): Promise<string> {
  const body: unknown = await response.json();
  if (typeof body === 'object' && body !== null && 'challenge' in body && typeof body.challenge === 'string') {
    return body.challenge;
  }
  throw new Error('no challenge');
}

async function proveAndroid(integrity: AppIntegrity, question: string): Promise<FiqhDeviceAttestation> {
  const installId = getInstallId();
  const requestHash = await digestStringAsync(CryptoDigestAlgorithm.SHA256, `fiqh:v1:android:${installId}:${question}`, {
    encoding: CryptoEncoding.HEX,
  });
  const token = await androidToken(integrity, requestHash);
  return { platform: 'android', assertion: `playintegrity:v1:${installId}:${token}` };
}

async function androidToken(integrity: AppIntegrity, requestHash: string): Promise<string> {
  await prepareAndroid(integrity);
  try {
    return await integrity.requestIntegrityCheckAsync(requestHash);
  } catch (error) {
    if (!hasErrorCode(error, 'ERR_APP_INTEGRITY_PROVIDER_INVALID')) {
      throw error;
    }
    androidPrepared = null;
    await prepareAndroid(integrity);
    return integrity.requestIntegrityCheckAsync(requestHash);
  }
}

function prepareAndroid(integrity: AppIntegrity): Promise<void> {
  androidPrepared ??= integrity.prepareIntegrityTokenProviderAsync(PLAY_CLOUD_PROJECT_NUMBER).catch((error: unknown) => {
    androidPrepared = null;
    throw error;
  });
  return androidPrepared;
}

function hasErrorCode(error: unknown, code: string): boolean {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === code;
}
