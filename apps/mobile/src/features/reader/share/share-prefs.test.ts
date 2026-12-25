import { storage, storageKeys } from '@/core/storage/mmkv';

import {
  readShareBackground,
  readShareMark,
  readShareShape,
  saveShareBackground,
  saveShareMark,
  saveShareShape,
} from './share-prefs';

describe('share image preferences', () => {
  beforeEach(() => {
    storage.remove(storageKeys.shareImage.background);
    storage.remove(storageKeys.shareImage.mark);
    storage.remove(storageKeys.shareImage.shape);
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

  describe('shape', () => {
    it('defaults to 9:16, saves the choice and reads it back', () => {
      expect(readShareShape()).toBe('portrait');
      expect(saveShareShape('landscape')).toBe('landscape');
      expect(readShareShape()).toBe('landscape');
    });

    it('reads an unknown stored string as 9:16', () => {
      storage.set(storageKeys.shareImage.shape, 'square');
      expect(readShareShape()).toBe('portrait');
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
