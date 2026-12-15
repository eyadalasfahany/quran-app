import * as Location from 'expo-location';

import { storage, storageKeys } from '@/core/storage/mmkv';

import { getCityById } from './cities';

/**
 * Stores the country of a GPS fix, which picks the prayer calculation method (ADR 0116). Offline or failing lookups keep
 * the stored value; this never throws and is never awaited on the prayer path.
 */
export async function refreshCountryCode(coords: { lat: number; lng: number }): Promise<void> {
  try {
    const [place] = await Location.reverseGeocodeAsync({ latitude: coords.lat, longitude: coords.lng });
    const iso = place?.isoCountryCode;
    if (typeof iso === 'string' && iso !== '' && iso.toUpperCase() !== storage.getString(storageKeys.salah.countryCode)) {
      storage.set(storageKeys.salah.countryCode, iso.toUpperCase());
    }
  } catch {
    // Keep the stored country.
  }
}

/** The country the prayer method is picked from: the stored code, else the manual city's (installs from before ADR 0116). */
export function prayerCountryCode(): string | undefined {
  const stored = storage.getString(storageKeys.salah.countryCode);
  if (stored !== undefined || storage.getString(storageKeys.salah.locationSource) !== 'manual') {
    return stored;
  }
  const cityId = storage.getString(storageKeys.salah.manualCityId);
  return cityId ? getCityById(cityId)?.iso : undefined;
}
