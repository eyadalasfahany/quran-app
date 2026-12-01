import { storage, storageKeys } from '@/core/storage/mmkv';

import { readShowArabic, saveShowArabic } from './show-arabic';

describe('show Arabic preference', () => {
  beforeEach(() => {
    storage.remove(storageKeys.duas.showArabic);
  });

  it('defaults to off', () => {
    expect(readShowArabic()).toBe(false);
  });

  it('saves and reads back the choice, and returns the value stored', () => {
    expect(saveShowArabic(true)).toBe(true);
    expect(readShowArabic()).toBe(true);
    expect(saveShowArabic(false)).toBe(false);
    expect(readShowArabic()).toBe(false);
  });

  it('reads an invalid stored value as off', () => {
    storage.set(storageKeys.duas.showArabic, 'not a flag' as unknown as boolean);
    expect(readShowArabic()).toBe(false);
  });
});
