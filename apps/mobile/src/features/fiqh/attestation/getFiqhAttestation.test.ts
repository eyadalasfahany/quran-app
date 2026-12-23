/* eslint-disable @typescript-eslint/no-require-imports -- each test loads a fresh module with jest.resetModules, so it must require. */
import { createHash } from 'node:crypto';

import type * as Api from '@/core/api';
import type * as Storage from '@/core/storage/mmkv';

import type * as Attestation from './getFiqhAttestation';

const mockPlatform: { OS: 'ios' | 'android' } = { OS: 'ios' };

jest.mock('react-native', () => ({ Platform: mockPlatform }));

jest.mock('expo-crypto', () => {
  const { createHash: hash } = jest.requireActual<typeof import('node:crypto')>('node:crypto');
  return {
    CryptoDigestAlgorithm: { SHA256: 'SHA-256' },
    CryptoEncoding: { HEX: 'hex' },
    digestStringAsync: (_algorithm: string, input: string) => Promise.resolve(hash('sha256').update(input, 'utf8').digest('hex')),
    randomUUID: () => 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee',
  };
});

const INSTALL_ID = 'aaaaaaaabbbbccccddddeeeeeeeeeeee';
const STUB = { platform: 'ios', assertion: `stub:v1:${INSTALL_ID}` };
const QUESTION = 'نص تجريبي — ليس سؤالًا';
const CHALLENGE = 'تحدٍّ تجريبي — challenge';
const CHALLENGES_PATH = '/fiqh/attestation/challenges';
const KEYS_PATH = '/fiqh/attestation/keys';

type IntegrityMock = {
  isSupported: boolean;
  generateKeyAsync: jest.Mock;
  attestKeyAsync: jest.Mock;
  generateAssertionAsync: jest.Mock;
  prepareIntegrityTokenProviderAsync: jest.Mock;
  requestIntegrityCheckAsync: jest.Mock;
};

const integrityFactory = (): IntegrityMock => ({
  isSupported: true,
  generateKeyAsync: jest.fn(),
  attestKeyAsync: jest.fn(),
  generateAssertionAsync: jest.fn(),
  prepareIntegrityTokenProviderAsync: jest.fn(() => Promise.resolve()),
  requestIntegrityCheckAsync: jest.fn(),
});

type Loaded = {
  attestation: typeof Attestation;
  storage: typeof Storage.storage;
  storageKeys: typeof Storage.storageKeys;
  /** Read lazily: the native module can be made to throw on require. */
  readonly integrity: IntegrityMock;
  apiPost: jest.Mock;
};

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { headers: { 'Content-Type': 'application/json' }, status });
}

/** Loads a fresh module (fresh in-memory state) with the native module and the API mocked. */
function load(nativeModule: () => unknown = integrityFactory): Loaded {
  jest.resetModules();
  jest.doMock('@expo/app-integrity', nativeModule);
  jest.doMock('@/core/api', () => ({ apiPost: jest.fn() }));
  const attestation = require('./getFiqhAttestation') as typeof Attestation;
  const { storage, storageKeys } = require('@/core/storage/mmkv') as typeof Storage;
  const { apiPost } = require('@/core/api') as { apiPost: jest.Mock } & typeof Api;
  storage.remove(storageKeys.fiqh.attestKeyId);
  storage.remove(storageKeys.fiqh.stubInstallId);
  return {
    attestation,
    storage,
    storageKeys,
    get integrity() {
      return require('@expo/app-integrity') as IntegrityMock;
    },
    apiPost,
  };
}

/** The server's answers: a challenge, and a 204 (or the given status) for the key registration. */
function serverAnswers(keyStatus = 204) {
  return (path: string) =>
    Promise.resolve(path === CHALLENGES_PATH ? json(201, { challenge: CHALLENGE }) : new Response(null, { status: keyStatus }));
}

describe('getFiqhAttestation on iOS', () => {
  beforeEach(() => {
    mockPlatform.OS = 'ios';
  });

  it('registers a key on first use, then signs the question', async () => {
    const { attestation, storage, storageKeys, integrity, apiPost } = load();
    apiPost.mockImplementation(serverAnswers());
    integrity.generateKeyAsync.mockResolvedValue('KEY1');
    integrity.attestKeyAsync.mockResolvedValue('ATTEST');
    integrity.generateAssertionAsync.mockResolvedValue('SIG==');

    const result = await attestation.getFiqhAttestation(QUESTION);

    expect(apiPost.mock.calls).toEqual([
      [CHALLENGES_PATH, {}],
      [KEYS_PATH, { key_id: 'KEY1', attestation: 'ATTEST', challenge: CHALLENGE }],
    ]);
    expect(integrity.attestKeyAsync).toHaveBeenCalledWith('KEY1', CHALLENGE);
    expect(integrity.generateAssertionAsync).toHaveBeenCalledWith('KEY1', `fiqh:v1:ios:KEY1:${QUESTION}`);
    expect(result).toEqual({ platform: 'ios', assertion: 'appattest:v1:KEY1:SIG==' });
    expect(storage.getString(storageKeys.fiqh.attestKeyId)).toBe('KEY1');
  });

  it('does not register again on the second use', async () => {
    const { attestation, integrity, apiPost } = load();
    apiPost.mockImplementation(serverAnswers());
    integrity.generateKeyAsync.mockResolvedValue('KEY1');
    integrity.attestKeyAsync.mockResolvedValue('ATTEST');
    integrity.generateAssertionAsync.mockResolvedValue('SIG==');

    await attestation.getFiqhAttestation(QUESTION);
    const second = await attestation.getFiqhAttestation(`${QUESTION} ٢`);

    expect(apiPost).toHaveBeenCalledTimes(2);
    expect(integrity.generateKeyAsync).toHaveBeenCalledTimes(1);
    expect(integrity.generateAssertionAsync).toHaveBeenLastCalledWith('KEY1', `fiqh:v1:ios:KEY1:${QUESTION} ٢`);
    expect(second.assertion).toBe('appattest:v1:KEY1:SIG==');
  });

  it('does not store the key id when the registration is not 204, and falls back to the stub', async () => {
    const { attestation, storage, storageKeys, integrity, apiPost } = load();
    apiPost.mockImplementation(serverAnswers(400));
    integrity.generateKeyAsync.mockResolvedValue('KEY1');
    integrity.attestKeyAsync.mockResolvedValue('ATTEST');

    const result = await attestation.getFiqhAttestation(QUESTION);

    expect(result).toEqual(STUB);
    expect(integrity.generateAssertionAsync).not.toHaveBeenCalled();
    expect(storage.getString(storageKeys.fiqh.attestKeyId)).toBeUndefined();
  });

  it('falls back to the stub when App Attest is not supported', async () => {
    const { attestation, integrity, apiPost } = load();
    integrity.isSupported = false;

    await expect(attestation.getFiqhAttestation(QUESTION)).resolves.toEqual(STUB);
    expect(apiPost).not.toHaveBeenCalled();
  });

  it('falls back to the stub when the native module cannot be required', async () => {
    const { attestation, apiPost } = load(() => {
      throw new Error('native module missing');
    });

    await expect(attestation.getFiqhAttestation(QUESTION)).resolves.toEqual(STUB);
    expect(apiPost).not.toHaveBeenCalled();
  });

  it('registers again once when the stored key is rejected', async () => {
    const { attestation, storage, storageKeys, integrity, apiPost } = load();
    storage.set(storageKeys.fiqh.attestKeyId, 'OLD');
    apiPost.mockImplementation(serverAnswers());
    integrity.generateAssertionAsync.mockRejectedValueOnce(new Error('stale key')).mockResolvedValueOnce('SIG==');
    integrity.generateKeyAsync.mockResolvedValue('NEW');
    integrity.attestKeyAsync.mockResolvedValue('ATTEST');

    const result = await attestation.getFiqhAttestation(QUESTION);

    expect(integrity.generateAssertionAsync.mock.calls).toEqual([
      ['OLD', `fiqh:v1:ios:OLD:${QUESTION}`],
      ['NEW', `fiqh:v1:ios:NEW:${QUESTION}`],
    ]);
    expect(integrity.generateKeyAsync).toHaveBeenCalledTimes(1);
    expect(result).toEqual({ platform: 'ios', assertion: 'appattest:v1:NEW:SIG==' });
    expect(storage.getString(storageKeys.fiqh.attestKeyId)).toBe('NEW');
  });

  it('falls back to the stub when a new key also cannot sign', async () => {
    const { attestation, storage, storageKeys, integrity, apiPost } = load();
    storage.set(storageKeys.fiqh.attestKeyId, 'OLD');
    apiPost.mockImplementation(serverAnswers());
    integrity.generateAssertionAsync.mockRejectedValue(new Error('no key'));
    integrity.generateKeyAsync.mockResolvedValue('NEW');
    integrity.attestKeyAsync.mockResolvedValue('ATTEST');

    await expect(attestation.getFiqhAttestation(QUESTION)).resolves.toEqual(STUB);
    expect(integrity.generateAssertionAsync).toHaveBeenCalledTimes(2);
  });

  it('registers one key for two concurrent first calls', async () => {
    const { attestation, integrity, apiPost } = load();
    apiPost.mockImplementation(serverAnswers());
    integrity.generateKeyAsync.mockResolvedValue('KEY1');
    integrity.attestKeyAsync.mockResolvedValue('ATTEST');
    integrity.generateAssertionAsync.mockResolvedValue('SIG==');

    const results = await Promise.all([attestation.getFiqhAttestation(QUESTION), attestation.getFiqhAttestation(`${QUESTION}!`)]);

    expect(integrity.generateKeyAsync).toHaveBeenCalledTimes(1);
    expect(apiPost.mock.calls.filter(([path]) => path === CHALLENGES_PATH)).toHaveLength(1);
    expect(results.map((result) => result.assertion)).toEqual(['appattest:v1:KEY1:SIG==', 'appattest:v1:KEY1:SIG==']);
  });

  it('falls back to the stub when the whole proof takes longer than 10 s', async () => {
    jest.useFakeTimers();
    const { attestation, integrity, apiPost } = load();
    apiPost.mockImplementation(serverAnswers());
    integrity.generateKeyAsync.mockReturnValue(new Promise<string>(() => undefined));

    const pending = attestation.getFiqhAttestation(QUESTION);
    await jest.advanceTimersByTimeAsync(10_000);

    await expect(pending).resolves.toEqual(STUB);
  });

  it('stays on the stub for the rest of the session after keepStubForSession', async () => {
    const { attestation, integrity, apiPost } = load();

    attestation.keepStubForSession();

    await expect(attestation.getFiqhAttestation(QUESTION)).resolves.toEqual(STUB);
    expect(apiPost).not.toHaveBeenCalled();
    expect(integrity.generateKeyAsync).not.toHaveBeenCalled();
  });

  it('forgets the stored key id on rejectFiqhProof', () => {
    const { attestation, storage, storageKeys } = load();
    storage.set(storageKeys.fiqh.attestKeyId, 'KEY1');

    attestation.rejectFiqhProof();

    expect(storage.getString(storageKeys.fiqh.attestKeyId)).toBeUndefined();
  });
});

describe('getFiqhAttestation on Android', () => {
  beforeEach(() => {
    mockPlatform.OS = 'android';
  });

  afterEach(() => {
    mockPlatform.OS = 'ios';
  });

  it('sends the SHA-256 of the exact string as the request hash, with the install id', async () => {
    const { attestation, integrity, storage, storageKeys } = load();
    integrity.requestIntegrityCheckAsync.mockResolvedValue('TOKEN');
    const expectedHash = createHash('sha256').update(`fiqh:v1:android:${INSTALL_ID}:${QUESTION}`, 'utf8').digest('hex');

    const result = await attestation.getFiqhAttestation(QUESTION);

    expect(storage.getString(storageKeys.fiqh.stubInstallId)).toBe(INSTALL_ID);
    expect(integrity.prepareIntegrityTokenProviderAsync).toHaveBeenCalledWith('696732877641');
    expect(integrity.requestIntegrityCheckAsync).toHaveBeenCalledWith(expectedHash);
    expect(result).toEqual({ platform: 'android', assertion: `playintegrity:v1:${INSTALL_ID}:TOKEN` });
  });

  it('prepares the provider once per session', async () => {
    const { attestation, integrity } = load();
    integrity.requestIntegrityCheckAsync.mockResolvedValue('TOKEN');

    await attestation.getFiqhAttestation(QUESTION);
    await attestation.getFiqhAttestation(`${QUESTION}!`);

    expect(integrity.prepareIntegrityTokenProviderAsync).toHaveBeenCalledTimes(1);
    expect(integrity.requestIntegrityCheckAsync).toHaveBeenCalledTimes(2);
  });

  it('prepares again and retries once when the provider is invalid', async () => {
    const { attestation, integrity } = load();
    const invalid = Object.assign(new Error('invalid provider'), { code: 'ERR_APP_INTEGRITY_PROVIDER_INVALID' });
    integrity.requestIntegrityCheckAsync.mockRejectedValueOnce(invalid).mockResolvedValueOnce('TOKEN');

    const result = await attestation.getFiqhAttestation(QUESTION);

    expect(integrity.prepareIntegrityTokenProviderAsync).toHaveBeenCalledTimes(2);
    expect(integrity.requestIntegrityCheckAsync).toHaveBeenCalledTimes(2);
    expect(result.assertion).toBe(`playintegrity:v1:${INSTALL_ID}:TOKEN`);
  });

  it('falls back to the stub when the verdict fails', async () => {
    const { attestation, integrity } = load();
    integrity.requestIntegrityCheckAsync.mockRejectedValue(new Error('google unreachable'));

    await expect(attestation.getFiqhAttestation(QUESTION)).resolves.toEqual({
      platform: 'android',
      assertion: `stub:v1:${INSTALL_ID}`,
    });
  });

  it('prepares again on the next question after the preparation failed', async () => {
    const { attestation, integrity } = load();
    integrity.prepareIntegrityTokenProviderAsync.mockRejectedValueOnce(new Error('no provider')).mockResolvedValueOnce(undefined);
    integrity.requestIntegrityCheckAsync.mockResolvedValue('TOKEN');

    await expect(attestation.getFiqhAttestation(QUESTION)).resolves.toMatchObject({ assertion: `stub:v1:${INSTALL_ID}` });
    await expect(attestation.getFiqhAttestation(QUESTION)).resolves.toMatchObject({ assertion: `playintegrity:v1:${INSTALL_ID}:TOKEN` });
    expect(integrity.prepareIntegrityTokenProviderAsync).toHaveBeenCalledTimes(2);
  });
});
