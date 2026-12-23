import * as Location from 'expo-location';

import { storage, storageKeys } from '@/core/storage/mmkv';

import { getCityById } from './cities';
import {
  getLocationPermissionStatus,
  getStoredLocationSource,
  getStoredManualCityId,
  type CoordinatesOptions,
  type LocationSource,
} from './location';
import { resolvePrayerCoordinates, savedPrayerCoordinates } from './prayer-coordinates';

/**
 * How long one location read serves every screen that asks for it. Home, Menu, Salah and Qibla all mount the same
 * location hook; without this each mount re-checked permission and re-read the GPS.
 */
export const LOCATION_CACHE_TTL_MS = 60 * 1000;

export type PrayerLocationSnapshot = {
  source: LocationSource;
  coords: { lat: number; lng: number } | null;
  cityId?: string;
  cityName?: { ar: string; en: string };
  permissionStatus: Location.PermissionStatus;
  /** True when the coordinates are the last known place, because no fresh fix was available (ADR 0086). */
  stale: boolean;
};

type Entry = { key: string; readAt: number; value: PrayerLocationSnapshot };

let entry: Entry | null = null;
let inFlight: { force: boolean; key: string; promise: Promise<PrayerLocationSnapshot> } | null = null;
// Bumped by invalidation, so a read that started before it does not write its stale result back.
let generation = 0;
// Mounted consumers (each usePrayerLocation) re-read the cache when it changes, so one refresh updates them all.
const listeners = new Set<() => void>();

function notifyPrayerLocation(): void {
  listeners.forEach((listener) => listener());
}

/** Calls `listener` whenever the cached location changes. Returns the unsubscribe function. */
export function subscribePrayerLocation(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** The stored choice the snapshot was read for. A change to any part of it makes the snapshot stale at once. */
function currentKey(): string {
  return JSON.stringify([
    getStoredLocationSource(),
    getStoredManualCityId() ?? null,
    storage.getNumber(storageKeys.salah.manualLat) ?? null,
    storage.getNumber(storageKeys.salah.manualLng) ?? null,
  ]);
}

/** The cached snapshot, if it is for the current choice and younger than the TTL. Synchronous, so it can seed a first render. */
export function peekPrayerLocation(now: number = Date.now()): PrayerLocationSnapshot | null {
  if (entry === null || entry.key !== currentKey() || now - entry.readAt >= LOCATION_CACHE_TTL_MS) {
    return null;
  }
  return entry.value;
}

async function readPrayerLocation(options: CoordinatesOptions): Promise<PrayerLocationSnapshot> {
  const source = getStoredLocationSource();
  const manualCityId = getStoredManualCityId();
  const permissionStatus = await getLocationPermissionStatus();
  const { coords, stale } = await resolvePrayerCoordinates(options);

  let cityName: { ar: string; en: string } | undefined;
  if (source === 'manual' && manualCityId) {
    const city = getCityById(manualCityId);
    if (city) {
      cityName = { ar: city.ar, en: city.en };
    }
  }
  return { source, coords, cityId: manualCityId, cityName, permissionStatus, stale: source === 'manual' ? false : stale };
}

/**
 * The first-render value for a consumer with no cached snapshot yet: the saved automatic place, labelled stale, so the
 * times show at once and the real read replaces it (ADR 0086). Null for a manual choice or nothing saved.
 */
export function seedPrayerLocation(): PrayerLocationSnapshot | null {
  const fresh = peekPrayerLocation();
  if (fresh !== null) {
    return fresh;
  }
  if (getStoredLocationSource() !== 'auto') {
    return null;
  }
  const coords = savedPrayerCoordinates();
  return coords === null
    ? null
    : { source: 'auto', coords, stale: true, permissionStatus: Location.PermissionStatus.UNDETERMINED };
}

/**
 * The location for the prayer screens: the cached snapshot when it is fresh, otherwise one read. Concurrent callers for
 * the same choice share that read.
 */
export function loadPrayerLocation(options: CoordinatesOptions = {}): Promise<PrayerLocationSnapshot> {
  const key = currentKey();
  const fresh = peekPrayerLocation();
  if (fresh !== null) {
    return Promise.resolve(fresh);
  }
  if (inFlight !== null && inFlight.key === key) {
    return inFlight.promise;
  }

  const token = generation;
  const promise: Promise<PrayerLocationSnapshot> = readPrayerLocation(options).then((value) => {
    if (token === generation) {
      entry = { key, readAt: Date.now(), value };
      notifyPrayerLocation();
    }
    return value;
  });
  const tracked = promise.finally(() => {
    if (inFlight?.promise === tracked) {
      inFlight = null;
    }
  });
  inFlight = { force: options.force === true, key, promise: tracked };
  return tracked;
}

/** Drops the cached snapshot and any read in flight: the next load reads fresh. Used after a permission or city change. */
export function invalidatePrayerLocation(): void {
  generation += 1;
  entry = null;
  inFlight = null;
  notifyPrayerLocation();
}

/**
 * Re-reads unless a read is already in flight, which the caller then shares. Several screens call this at once on
 * foreground. A forced read never settles for an ordinary one in flight, which may answer from the saved place.
 */
export function reloadPrayerLocation(options: CoordinatesOptions = {}): Promise<PrayerLocationSnapshot> {
  if (inFlight === null || (options.force === true && !inFlight.force)) {
    invalidatePrayerLocation();
  }
  return loadPrayerLocation(options);
}
