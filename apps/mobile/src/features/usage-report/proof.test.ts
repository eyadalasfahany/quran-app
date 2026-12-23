/* eslint-disable @typescript-eslint/no-require-imports -- each test loads a fresh module with jest.resetModules, so it must require. */
import { createHash } from 'node:crypto';

import type * as Storage from '@/core/storage/mmkv';

import type * as Proof from './proof';
import type * as ReportState from './report-state';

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
const KEY_ID = `${'A'.repeat(43)}=`;
const CHALLENGE = 'c'.repeat(43);
const CANONICAL = 'usage:v1:2026-12-21:ios:0:0:0:0:0:0:0:0:0:0:0:0:none:0:0:';
const NOW = Date.UTC(2026, 11, 22, 9);

// The server's patterns (UsageReporterVerifier).
const APP_ATTEST_KEY = /^appattestkey:v1:([A-Za-z0-9_-]{16,64}):([A-Za-z0-9+/]{43}=):([A-Za-z0-9_-]{43}):([A-Za-z0-9+/=]+)$/;
const PLAY_INTEGRITY = /^playintegrity:v1:([A-Za-z0-9_-]{16,64}):(\S+)$/;

const integrity = {
  isSupported: true,
  attestKeyAsync: jest.fn(),
  generateKeyAsync: jest.fn(),
  prepareIntegrityTokenProviderAsync: jest.fn(),
  requestIntegrityCheckAsync: jest.fn(),
};
const apiPost = jest.fn();

function load(nativeModule: () => unknown = () => integrity) {
  jest.resetModules();
  jest.doMock('@expo/app-integrity', nativeModule);
  jest.doMock('@/core/api', () => ({ apiPost }));
  const { storage } = require('@/core/storage/mmkv') as typeof Storage;
  storage.clearAll();
  return {
    getUsageProof: (require('./proof') as typeof Proof).getUsageProof,
    writeReportPass: (require('./report-state') as typeof ReportState).writeReportPass,
  };
}

function passUntil(ms: number): string {
  return `v1.${Math.floor(ms / 1000)}.${'m'.repeat(43)}`;
}

beforeEach(() => {
  jest.useFakeTimers({ now: NOW });
  mockPlatform.OS = 'ios';
  integrity.isSupported = true;
  integrity.generateKeyAsync.mockReset().mockResolvedValue(KEY_ID);
  integrity.attestKeyAsync.mockReset().mockResolvedValue('YXR0ZXN0');
  integrity.prepareIntegrityTokenProviderAsync.mockReset().mockResolvedValue(undefined);
  integrity.requestIntegrityCheckAsync.mockReset().mockResolvedValue('token');
  apiPost.mockReset().mockImplementation(() => Promise.resolve(new Response(JSON.stringify({ challenge: CHALLENGE }), { status: 201 })));
});

afterEach(() => {
  jest.useRealTimers();
});

const STUB = { platform: 'ios', proof: `stub:v1:${INSTALL_ID}` };

describe('getUsageProof', () => {
  it('attests a new iPhone key over the challenge and the install id, in the form the server reads', async () => {
    const { platform, proof } = await load().getUsageProof(CANONICAL);
    expect(platform).toBe('ios');
    expect(APP_ATTEST_KEY.exec(proof)?.slice(1)).toEqual([INSTALL_ID, KEY_ID, CHALLENGE, 'YXR0ZXN0']);
    expect(apiPost).toHaveBeenCalledWith('/fiqh/attestation/challenges', {});
    expect(integrity.attestKeyAsync).toHaveBeenCalledWith(KEY_ID, `${CHALLENGE}:${INSTALL_ID}`);
  });

  it('asks Play Integrity on Android with the hash of the canonical report', async () => {
    mockPlatform.OS = 'android';
    const { platform, proof } = await load().getUsageProof(CANONICAL);
    expect(platform).toBe('android');
    expect(PLAY_INTEGRITY.exec(proof)?.slice(1)).toEqual([INSTALL_ID, 'token']);
    const hash = createHash('sha256').update(`fiqh:v1:android:${INSTALL_ID}:${CANONICAL}`, 'utf8').digest('hex');
    expect(integrity.requestIntegrityCheckAsync).toHaveBeenCalledWith(hash);
  });

  it.each(['ios', 'android'] as const)('sends the stub and asks nobody while a pass is live (%s)', async (os) => {
    mockPlatform.OS = os;
    const { getUsageProof, writeReportPass } = load();
    writeReportPass(passUntil(NOW + 24 * 60 * 60 * 1000));
    await expect(getUsageProof(CANONICAL)).resolves.toEqual({ ...STUB, platform: os });
    expect(apiPost).not.toHaveBeenCalled();
    expect(integrity.generateKeyAsync).not.toHaveBeenCalled();
    expect(integrity.requestIntegrityCheckAsync).not.toHaveBeenCalled();
  });

  it.each([
    ['expired', passUntil(NOW - 1000)],
    ['about to expire', passUntil(NOW + 60 * 1000)],
    ['unreadable', 'nonsense'],
  ])('makes a real proof when the pass is %s', async (_name, pass) => {
    const { getUsageProof, writeReportPass } = load();
    writeReportPass(pass);
    expect((await getUsageProof(CANONICAL)).proof).toMatch(APP_ATTEST_KEY);
  });

  it('sends the stub when the phone does not support App Attest or the build lacks the native module', async () => {
    integrity.isSupported = false;
    await expect(load().getUsageProof(CANONICAL)).resolves.toEqual(STUB);
    const noModule = load(() => {
      throw new Error('no native module');
    });
    await expect(noModule.getUsageProof(CANONICAL)).resolves.toEqual(STUB);
  });

  it('sends the stub when the challenge is refused, and stops asking after three tries in a session', async () => {
    apiPost.mockImplementation(() => Promise.resolve(new Response(null, { status: 429 })));
    const { getUsageProof } = load();
    for (let i = 0; i < 5; i += 1) {
      await expect(getUsageProof(CANONICAL)).resolves.toEqual(STUB);
    }
    expect(apiPost).toHaveBeenCalledTimes(3);
    expect(integrity.generateKeyAsync).not.toHaveBeenCalled();
  });

  it('gives up on an iPhone that does not answer in ten seconds', async () => {
    integrity.attestKeyAsync.mockReturnValue(new Promise(() => {}));
    const proof = load().getUsageProof(CANONICAL);
    await jest.advanceTimersByTimeAsync(10_000);
    await expect(proof).resolves.toEqual(STUB);
  });
});
