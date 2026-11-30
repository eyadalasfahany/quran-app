import { storage, storageKeys } from '@/core/storage/mmkv';

import { hasSeen, markSeen, unmarkSeen } from './seen';

describe('whats-new seen ids', () => {
  beforeEach(() => {
    storage.remove(storageKeys.whatsNew.seenIds);
  });

  it('remembers a seen id', () => {
    expect(hasSeen(1)).toBe(false);
    markSeen(1);
    expect(hasSeen(1)).toBe(true);
    expect(hasSeen(2)).toBe(false);
  });

  it('keeps the last 50 of 51 ids', () => {
    for (let id = 1; id <= 51; id += 1) {
      markSeen(id);
    }
    expect(hasSeen(1)).toBe(false);
    expect(hasSeen(2)).toBe(true);
    expect(hasSeen(51)).toBe(true);
    expect(JSON.parse(storage.getString(storageKeys.whatsNew.seenIds) ?? '[]')).toHaveLength(50);
  });

  it('forgets an unmarked id and keeps the others', () => {
    markSeen(1);
    markSeen(2);
    unmarkSeen(1);
    expect(hasSeen(1)).toBe(false);
    expect(hasSeen(2)).toBe(true);
  });

  it('treats a corrupt value as nothing seen', () => {
    storage.set(storageKeys.whatsNew.seenIds, '{not json');
    expect(hasSeen(1)).toBe(false);
    markSeen(1);
    expect(hasSeen(1)).toBe(true);
  });
});
