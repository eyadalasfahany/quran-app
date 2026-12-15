import { storage, storageKeys } from '@/core/storage/mmkv';

import { isOnboardingComplete } from './onboarding-state';

export const TAB_INTRO_IDS = ['home', 'mushaf', 'my-quran', 'listen', 'menu'] as const;
export type TabIntroId = (typeof TAB_INTRO_IDS)[number];

/** The tab intros the person has dismissed on this device (ADR 0119). Missing, invalid or unknown entries count as unseen. */
export function readSeenTabIntros(): TabIntroId[] {
  const raw = storage.getString(storageKeys.tabIntrosSeen);
  if (raw === undefined) {
    return [];
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }
    return TAB_INTRO_IDS.filter((id) => parsed.includes(id));
  } catch {
    return [];
  }
}

export function hasSeenTabIntro(id: TabIntroId): boolean {
  return readSeenTabIntros().includes(id);
}

/** Marks a tab's intro as dismissed. Marking it again writes nothing. */
export function markTabIntroSeen(id: TabIntroId): void {
  const seen = readSeenTabIntros();
  if (seen.includes(id)) {
    return;
  }
  storage.set(storageKeys.tabIntrosSeen, JSON.stringify([...seen, id]));
}

/**
 * Upgrades: a person who already finished onboarding before tab intros existed sees none of them. Runs once at start;
 * it does nothing when the key is already there, so a fresh install (onboarding not yet complete) keeps every intro.
 */
export function seedTabIntrosForUpgrade(): void {
  if (!isOnboardingComplete() || storage.contains(storageKeys.tabIntrosSeen)) {
    return;
  }
  storage.set(storageKeys.tabIntrosSeen, JSON.stringify(TAB_INTRO_IDS));
}
