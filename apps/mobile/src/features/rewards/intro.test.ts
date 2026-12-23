import { storage, storageKeys } from '@/core/storage/mmkv';

import { hasSeenRewardsIntro, markRewardsIntroSeen } from './intro';

describe('rewards intro state', () => {
  beforeEach(() => {
    storage.clearAll();
  });

  it('is unseen on a fresh device', () => {
    expect(hasSeenRewardsIntro()).toBe(false);
  });

  it('stays seen once marked, under the rewards.introSeen key', () => {
    markRewardsIntroSeen();

    expect(hasSeenRewardsIntro()).toBe(true);
    expect(storage.getBoolean(storageKeys.rewards.introSeen)).toBe(true);
  });

  it('treats a non-boolean stored value as unseen', () => {
    storage.set(storageKeys.rewards.introSeen, 'yes');

    expect(hasSeenRewardsIntro()).toBe(false);
  });
});
