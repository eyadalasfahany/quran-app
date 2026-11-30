import { storage, storageKeys } from '@/core/storage/mmkv';

/** Enough to cover every live announcement; older ids drop off. */
const KEEP = 50;

function seenIds(): number[] {
  const raw = storage.getString(storageKeys.whatsNew.seenIds);
  if (raw === undefined) {
    return [];
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((id): id is number => typeof id === 'number') : [];
  } catch {
    return [];
  }
}

export function hasSeen(id: number): boolean {
  return seenIds().includes(id);
}

/** Remembers an announcement on this phone, so it never shows twice (the last 50 ids, oldest first). */
export function markSeen(id: number): void {
  const ids = [...seenIds().filter((seen) => seen !== id), id].slice(-KEEP);
  storage.set(storageKeys.whatsNew.seenIds, JSON.stringify(ids));
}

/** Forgets an announcement that an update pop-up took over before it was answered, so it shows again after the reload. */
export function unmarkSeen(id: number): void {
  storage.set(storageKeys.whatsNew.seenIds, JSON.stringify(seenIds().filter((seen) => seen !== id)));
}
