import { storage, storageKeys } from '@/core/storage/mmkv';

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
 * it does nothing when the key is already there. A person who has read before counts too (their onboarding is done).
 *
 * The Reciter onboarding step writes `audio.reciterId` on the tap, before `completeOnboarding()`. So that key is not
 * used here: a fresh install restarted mid-onboarding would otherwise look like an upgrader and never see its intros.
 */
export function seedTabIntrosForUpgrade(): void {
  const finishedOnboarding = storage.getBoolean(storageKeys.onboardingCompleted) === true;
  const readBefore = storage.contains(storageKeys.readerLastVerseKey);
  if (!(finishedOnboarding || readBefore) || storage.contains(storageKeys.tabIntrosSeen)) {
    return;
  }
  storage.set(storageKeys.tabIntrosSeen, JSON.stringify(TAB_INTRO_IDS));
}
