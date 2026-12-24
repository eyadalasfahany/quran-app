import { storage, storageKeys } from '@/core/storage/mmkv';

import { readSavedMadhhab } from './saved-madhhab';

describe('readSavedMadhhab', () => {
  beforeEach(() => {
    storage.remove(storageKeys.zakat.madhhab);
  });

  it('is null when no madhhab was picked', () => {
    expect(readSavedMadhhab()).toBeNull();
  });

  it('returns the saved madhhab', () => {
    storage.set(storageKeys.zakat.madhhab, 'shafii');
    expect(readSavedMadhhab()).toBe('shafii');
  });

  it('is null when the saved value is no longer one of the options', () => {
    storage.set(storageKeys.zakat.madhhab, 'retired');
    expect(readSavedMadhhab()).toBeNull();
  });
});
