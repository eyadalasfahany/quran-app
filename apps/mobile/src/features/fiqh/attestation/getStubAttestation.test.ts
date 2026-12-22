import { storage, storageKeys } from '@/core/storage/mmkv';

import { getStubAttestation } from './getStubAttestation';

jest.mock('expo-crypto', () => ({
  randomUUID: () => 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee',
}));

jest.mock('react-native', () => ({
  Platform: { OS: 'ios' },
}));

describe('getStubAttestation', () => {
  beforeEach(() => {
    storage.remove(storageKeys.fiqh.stubInstallId);
  });

  it('creates an install id on first call and reuses it on the second', () => {
    const first = getStubAttestation();
    const second = getStubAttestation();

    expect(first.assertion).toBe('stub:v1:aaaaaaaabbbbccccddddeeeeeeeeeeee');
    expect(second).toEqual(first);
  });

  it('reports ios platform when Platform.OS is ios', () => {
    expect(getStubAttestation().platform).toBe('ios');
  });
});
