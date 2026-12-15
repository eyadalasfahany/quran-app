import { storage, storageKeys } from '@/core/storage/mmkv';

import { readShareBackground, readShareMark, saveShareBackground, saveShareMark } from './share-prefs';

describe('share image preferences', () => {
  beforeEach(() => {
    storage.remove(storageKeys.shareImage.background);
    storage.remove(storageKeys.shareImage.mark);
  });

  describe('background', () => {
    it('defaults to green', () => {
      expect(readShareBackground()).toBe('green');
    });

    it('saves and reads back the choice, and returns the value stored', () => {
      expect(saveShareBackground('navy')).toBe('navy');
      expect(readShareBackground()).toBe('navy');
      expect(saveShareBackground('white')).toBe('white');
      expect(readShareBackground()).toBe('white');
    });

    it('reads an unknown stored string as green', () => {
      storage.set(storageKeys.shareImage.background, 'purple');
      expect(readShareBackground()).toBe('green');
    });
  });

  describe('mark', () => {
    it('defaults to on', () => {
      expect(readShareMark()).toBe(true);
    });

    it('saves and reads back the choice, and returns the value stored', () => {
      expect(saveShareMark(false)).toBe(false);
      expect(readShareMark()).toBe(false);
      expect(saveShareMark(true)).toBe(true);
      expect(readShareMark()).toBe(true);
    });

    it('reads an invalid stored value as on', () => {
      storage.set(storageKeys.shareImage.mark, 'not a flag' as unknown as boolean);
      expect(readShareMark()).toBe(true);
    });
  });
});
