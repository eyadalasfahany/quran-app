import { storage, storageKeys } from '@/core/storage/mmkv';

import { getFiqhAttestation } from './getFiqhAttestation';

jest.mock('expo-crypto', () => ({
  randomUUID: () => 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee',
}));

jest.mock('react-native', () => ({
  Platform: { OS: 'ios' },
}));

describe('getFiqhAttestation', () => {
  beforeEach(() => {
    storage.remove(storageKeys.fiqh.stubInstallId);
  });

  it('creates an install id on first call and reuses it on the second', () => {
    const first = getFiqhAttestation();
    const second = getFiqhAttestation();

    expect(first.assertion).toBe('stub:v1:aaaaaaaabbbbccccddddeeeeeeeeeeee');
    expect(second).toEqual(first);
  });

  it('reports ios platform when Platform.OS is ios', () => {
    expect(getFiqhAttestation().platform).toBe('ios');
  });
});