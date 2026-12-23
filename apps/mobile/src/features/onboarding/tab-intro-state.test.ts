import { PERSONAL_STORAGE_KEYS } from '@/core/db/user/clear';
import { storage, storageKeys } from '@/core/storage/mmkv';

import { completeOnboarding } from './onboarding-state';
import {
  hasSeenTabIntro,
  markTabIntroSeen,
  readSeenTabIntros,
  seedTabIntrosForUpgrade,
  TAB_INTRO_IDS,
} from './tab-intro-state';

const storedSeen = () => JSON.parse(storage.getString(storageKeys.tabIntrosSeen) ?? 'null') as unknown;

describe('tab-intro-state', () => {
  beforeEach(() => {
    storage.remove(storageKeys.tabIntrosSeen);
    storage.remove(storageKeys.onboardingCompleted);
    storage.remove(storageKeys.readerLastVerseKey);
    storage.remove(storageKeys.audioReciterId);
  });

  it('treats every tab intro as unseen by default', () => {
    expect(readSeenTabIntros()).toEqual([]);
    for (const id of TAB_INTRO_IDS) {
      expect(hasSeenTabIntro(id)).toBe(false);
    }
  });

  it('marks one tab seen and leaves the others unseen', () => {
    markTabIntroSeen('home');

    expect(hasSeenTabIntro('home')).toBe(true);
    expect(hasSeenTabIntro('mushaf')).toBe(false);
    expect(hasSeenTabIntro('my-quran')).toBe(false);
    expect(hasSeenTabIntro('listen')).toBe(false);
    expect(hasSeenTabIntro('menu')).toBe(false);
  });

  it('keeps one entry when a tab is marked twice', () => {
    markTabIntroSeen('mushaf');
    markTabIntroSeen('mushaf');

    expect(storedSeen()).toEqual(['mushaf']);
  });

  it('ignores invalid JSON, non-array JSON and unknown ids', () => {
    storage.set(storageKeys.tabIntrosSeen, '{not json');
    expect(readSeenTabIntros()).toEqual([]);

    storage.set(storageKeys.tabIntrosSeen, JSON.stringify({ home: true }));
    expect(readSeenTabIntros()).toEqual([]);

    storage.set(storageKeys.tabIntrosSeen, JSON.stringify(['salah', 42, 'listen']));
    expect(readSeenTabIntros()).toEqual(['listen']);
  });

  it('seeds every tab as seen for a person who finished onboarding before tab intros', () => {
    storage.set(storageKeys.onboardingCompleted, true);

    seedTabIntrosForUpgrade();

    expect(readSeenTabIntros()).toEqual([...TAB_INTRO_IDS]);
  });

  it('seeds an upgrader who has only reader prefs', () => {
    storage.set(storageKeys.readerLastVerseKey, '1:1');

    seedTabIntrosForUpgrade();

    expect(readSeenTabIntros()).toEqual([...TAB_INTRO_IDS]);
  });

  it('leaves an existing key alone when seeding', () => {
    storage.set(storageKeys.onboardingCompleted, true);
    storage.set(storageKeys.tabIntrosSeen, JSON.stringify(['home']));

    seedTabIntrosForUpgrade();

    expect(readSeenTabIntros()).toEqual(['home']);
  });

  it('keeps every intro unseen on a fresh install after completing onboarding', () => {
    completeOnboarding();
    seedTabIntrosForUpgrade();

    expect(readSeenTabIntros()).toEqual([]);
  });

  it('writes nothing when onboarding is not complete', () => {
    seedTabIntrosForUpgrade();

    expect(storage.contains(storageKeys.tabIntrosSeen)).toBe(false);
  });

  it('does not seed a fresh install that has only picked a reciter (restarted mid-onboarding)', () => {
    storage.set(storageKeys.audioReciterId, 'FIXTURE reciter 1');

    seedTabIntrosForUpgrade();

    expect(storage.contains(storageKeys.tabIntrosSeen)).toBe(false);
    expect(readSeenTabIntros()).toEqual([]);
  });

  it('seeds a person with onboarding completed and no seen key', () => {
    storage.set(storageKeys.onboardingCompleted, true);

    seedTabIntrosForUpgrade();

    expect(readSeenTabIntros()).toEqual([...TAB_INTRO_IDS]);
  });

  it('seeds a person who has read before (last-read verse set) and no seen key', () => {
    storage.set(storageKeys.readerLastVerseKey, '2:255');

    seedTabIntrosForUpgrade();

    expect(readSeenTabIntros()).toEqual([...TAB_INTRO_IDS]);
  });

  it('leaves the seen key untouched when it is present, even with onboarding completed and a reciter', () => {
    storage.set(storageKeys.onboardingCompleted, true);
    storage.set(storageKeys.audioReciterId, 'FIXTURE reciter 1');
    storage.set(storageKeys.tabIntrosSeen, JSON.stringify(['mushaf']));

    seedTabIntrosForUpgrade();

    expect(storedSeen()).toEqual(['mushaf']);
  });

  it('is not one of the personal keys that «مسح البيانات» removes', () => {
    expect(PERSONAL_STORAGE_KEYS).not.toContain(storageKeys.tabIntrosSeen);
  });
});
