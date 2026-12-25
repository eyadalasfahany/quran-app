import { reportActivity, deferActivity } from '@/features/rewards/recording/buffer';
import { markActivity } from '@/features/rewards/data/activity-repository';
import { storage, storageKeys } from '@/core/storage/mmkv';
import { getStoredLocationSource } from '@/features/salah/data/location';
import { savedPrayerCoordinates } from '@/features/salah/data/prayer-coordinates';
import { prevPrayer, timesFor } from '@/features/salah/data/prayer-times';

import { dateOfKey, muhasabaDayKey } from './day-key';
import { everydayUnitMetric, isSalawatLabel, muhasabaMetric, POST_PRAYER_ITEM } from './known';

/** The saved place, read without waiting: a recorder never holds a tap. Injected for tests. */
type Coords = { lat: number; lng: number } | null;

function storedPlace(): Coords {
  if (getStoredLocationSource() === 'manual') {
    const lat = storage.getNumber(storageKeys.salah.manualLat);
    const lng = storage.getNumber(storageKeys.salah.manualLng);
    if (lat !== undefined && lng !== undefined) {
      return { lat, lng };
    }
  }
  return savedPrayerCoordinates();
}

/** Marks a deed on the muhasaba day of the moment it was done: Azkar of the night after midnight stay with their night. */
function markDeed(itemKeyAt: (now: Date, coords: Coords) => string | null, readCoords: () => Coords): void {
  deferActivity((store) => {
    const now = new Date((store.now ?? Date.now)());
    const coords = readCoords();
    const itemKey = itemKeyAt(now, coords);
    if (itemKey === null) {
      return false;
    }
    const day = muhasabaDayKey(now, coords === null ? null : timesFor(now, coords).fajr);
    markActivity(muhasabaMetric(itemKey), { ...store, now: () => dateOfKey(day).getTime() });
    return true;
  });
}

/** An Azkar session was finished. The after-prayer Azkar go to the last prayer; without a place, no prayer is guessed. */
export function reportMuhasabaSession(categoryId: string, readCoords: () => Coords = storedPlace): void {
  if (categoryId === 'before_sleep') {
    markDeed(() => 'sleeping-dhikr', readCoords);
  } else if (categoryId === 'after_prayer') {
    markDeed((now, coords) => (coords === null ? null : POST_PRAYER_ITEM[prevPrayer(timesFor(now, coords), now, coords).name]), readCoords);
  }
}

/** Azkar units said in full: the everyday ones count toward their deed. */
export function reportMuhasabaUnits(unitKeys: Iterable<string>): void {
  for (const unitKey of unitKeys) {
    const metric = everydayUnitMetric(unitKey);
    if (metric !== null) {
      deferActivity((store) => {
        markActivity(metric, store);
        return true;
      });
    }
  }
}

/** One tap of the misbaha, counted when its label names the salawat. */
export function reportMuhasabaTap(label: string): void {
  if (isSalawatLabel(label)) {
    reportActivity(muhasabaMetric('prayer-on-prophet'));
  }
}
