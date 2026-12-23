import { storage, storageKeys } from '@/core/storage/mmkv';

/**
 * The one-time «الأوسمة والمواظبة» intro (`rewards.md` §5.4, R9). Stored once the person closes it, so it never comes
 * back on this device. Clearing personal data does not clear it: the intro explains the feature, not the person's data.
 */
export function hasSeenRewardsIntro(): boolean {
  return storage.getBoolean(storageKeys.rewards.introSeen) === true;
}

export function markRewardsIntroSeen(): void {
  storage.set(storageKeys.rewards.introSeen, true);
}

/** The intro opens on the Home tab only. */
export function isRewardsIntroRoute(segments: readonly string[]): boolean {
  return segments.length === 2 && segments[0] === '(main)' && segments[1] === '(home)';
}
