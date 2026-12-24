import { storageKeys } from '@/core/storage/mmkv';

import { mmkvKeyValue, type KeyValue } from './local-store';

/**
 * «كيف نلعب؟» opens by itself the first time a room is made or joined, and never again on this phone (developer, 24 Dec 2026).
 * `takeFirstTime` answers once: true the first time, false after, and it marks the tutorial as seen when it answers true.
 */
export function takeFirstTimeHowTo(kv: KeyValue = mmkvKeyValue): boolean {
  if (kv.getString(storageKeys.quizRooms.howToSeen) === '1') {
    return false;
  }
  kv.set(storageKeys.quizRooms.howToSeen, '1');
  return true;
}

export function hasSeenHowTo(kv: KeyValue = mmkvKeyValue): boolean {
  return kv.getString(storageKeys.quizRooms.howToSeen) === '1';
}
