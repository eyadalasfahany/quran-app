import * as Location from 'expo-location';

import { storage, storageKeys } from '@/core/storage/mmkv';
import { coordsFromKey, coordsKey, readSyncState, type SyncCoordinates } from '@/features/notifications/sync-state';

import { refreshCountryCode } from './country';
import { getCoordinates, getLocationPermissionStatus, getStoredLocationSource, type CoordinatesOptions } from './location';

/**
 * The one fallback every prayer consumer shares (ADR 0086). `getCoordinates` stays fresh-or-null. Here, a missing fix
 * uses the last automatic place, then the last prayer sync's coordinates (a backstop for installs from before the saved
 * place), and says so through `stale`.
 */

/** The last automatic fix, kept at two decimals (about 1 km) and written only when it changes. */
function savedAutoCoords(): SyncCoordinates | null {
  return coordsFromKey(storage.getString(storageKeys.salah.lastAutoCoords));
}

function lastSyncCoords(): SyncCoordinates | null {
  return coordsFromKey(readSyncState(storageKeys.salah.notificationsSync)?.coordsKey);
}

/** The saved coordinates for a first render, without a fresh read. */
export function savedPrayerCoordinates(): SyncCoordinates | null {
  return savedAutoCoords() ?? lastSyncCoords();
}

/**
 * The place a period key is read from, read without waiting: the manual place when one is set, else the saved prayer
 * coordinates. Injected for tests where a recorder must not hold a tap.
 */
export function storedPrayerPlace(): { lat: number; lng: number } | null {
  if (getStoredLocationSource() === 'manual') {
    const lat = storage.getNumber(storageKeys.salah.manualLat);
    const lng = storage.getNumber(storageKeys.salah.manualLng);
    if (lat !== undefined && lng !== undefined) {
      return { lat, lng };
    }
  }
  return savedPrayerCoordinates();
}

/**
 * Prayer times move by about a minute over 20 km, so the phone is asked for its place only this often, not on every
 * open (developer, 23 Dec 2026: opening the app must not use the battery on location). A new time zone, or the person
 * asking for their place, reads it at once.
 */
export const AUTO_READ_INTERVAL_MS = 6 * 60 * 60 * 1000;

/** After a read that found no fix (indoors), the saved place stands in for this long before the next try. */
export const AUTO_RETRY_INTERVAL_MS = 60 * 60 * 1000;

type AutoRead = { at: number; timeZone: string; ok: boolean };

function currentTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
}

function writeAutoRead(ok: boolean): void {
  storage.set(storageKeys.salah.lastAutoRead, JSON.stringify({ at: Date.now(), timeZone: currentTimeZone(), ok } satisfies AutoRead));
}

/** The last automatic read while it is still recent enough to stand, else null. A clock moved back makes it old. */
function recentAutoRead(): AutoRead | null {
  const raw = storage.getString(storageKeys.salah.lastAutoRead);
  if (raw === undefined) {
    return null;
  }
  try {
    const read = JSON.parse(raw) as AutoRead;
    const age = Date.now() - read.at;
    const limit = read.ok ? AUTO_READ_INTERVAL_MS : AUTO_RETRY_INTERVAL_MS;
    return age >= 0 && age < limit && read.timeZone === currentTimeZone() ? read : null;
  } catch {
    return null;
  }
}

/** The saved place, when it was read recently and location is still allowed: then the phone is not asked at all. */
async function recentPlace(options: CoordinatesOptions): Promise<{ coords: SyncCoordinates; stale: boolean } | null> {
  // The passive last position costs no battery, so it is still taken when it is all the caller wants.
  if (options.force === true || options.lastKnownOnly === true || getStoredLocationSource() !== 'auto') {
    return null;
  }
  const read = recentAutoRead();
  const coords = savedAutoCoords();
  if (read === null || coords === null || (await getLocationPermissionStatus()) !== Location.PermissionStatus.GRANTED) {
    return null;
  }
  return { coords, stale: !read.ok };
}

export async function resolvePrayerCoordinates(
  options: CoordinatesOptions = {},
): Promise<{ coords: SyncCoordinates | null; stale: boolean }> {
  const recent = await recentPlace(options);
  if (recent !== null) {
    return recent;
  }
  const coords = await getCoordinates(options);
  // The passive last position does not count as a read: it can be a day old. A refused permission does not either, so
  // allowing location in Settings is picked up at once.
  if (
    options.lastKnownOnly !== true &&
    getStoredLocationSource() === 'auto' &&
    (coords !== null || (await getLocationPermissionStatus()) === Location.PermissionStatus.GRANTED)
  ) {
    writeAutoRead(coords !== null);
  }
  if (coords !== null) {
    if (getStoredLocationSource() === 'auto') {
      const next = coordsKey(coords);
      if (storage.getString(storageKeys.salah.lastAutoCoords) !== next) {
        storage.set(storageKeys.salah.lastAutoCoords, next);
        void refreshCountryCode(coords);
      } else if (storage.getString(storageKeys.salah.countryCode) === undefined) {
        void refreshCountryCode(coords);
      }
    }
    return { coords, stale: false };
  }
  const fallback = savedPrayerCoordinates();
  return { coords: fallback, stale: fallback !== null };
}
