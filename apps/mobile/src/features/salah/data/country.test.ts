import * as Location from 'expo-location';

import { prayerCountryCode, refreshCountryCode } from './country';
import { storage, storageKeys } from '../../../core/storage/mmkv';

jest.mock('expo-location', () => ({
  reverseGeocodeAsync: jest.fn(),
}));

const COORDS = { lat: 30.0444, lng: 31.2357 };

describe('refreshCountryCode', () => {
  beforeEach(() => {
    storage.clearAll();
    jest.mocked(Location.reverseGeocodeAsync).mockReset();
  });

  it('stores the upper-cased country of the fix', async () => {
    jest.mocked(Location.reverseGeocodeAsync).mockResolvedValueOnce([{ isoCountryCode: 'eg' } as Location.LocationGeocodedAddress]);

    await refreshCountryCode(COORDS);

    expect(Location.reverseGeocodeAsync).toHaveBeenCalledWith({ latitude: COORDS.lat, longitude: COORDS.lng });
    expect(storage.getString(storageKeys.salah.countryCode)).toBe('EG');
  });

  it('keeps the stored country when the lookup rejects', async () => {
    storage.set(storageKeys.salah.countryCode, 'SA');
    jest.mocked(Location.reverseGeocodeAsync).mockRejectedValueOnce(new Error('offline'));

    await expect(refreshCountryCode(COORDS)).resolves.toBeUndefined();
    expect(storage.getString(storageKeys.salah.countryCode)).toBe('SA');
  });

  it('keeps the stored country when the lookup is empty', async () => {
    storage.set(storageKeys.salah.countryCode, 'SA');
    jest.mocked(Location.reverseGeocodeAsync).mockResolvedValueOnce([]);

    await refreshCountryCode(COORDS);
    expect(storage.getString(storageKeys.salah.countryCode)).toBe('SA');
  });
});

describe('prayerCountryCode', () => {
  beforeEach(() => storage.clearAll());

  it('returns the stored country', () => {
    storage.set(storageKeys.salah.countryCode, 'EG');
    expect(prayerCountryCode()).toBe('EG');
  });

  it("falls back to the manual city's country when none is stored", () => {
    storage.set(storageKeys.salah.locationSource, 'manual');
    storage.set(storageKeys.salah.manualCityId, 'makkah');
    expect(prayerCountryCode()).toBe('SA');
  });

  it('is undefined for an automatic location with no stored country', () => {
    storage.set(storageKeys.salah.locationSource, 'auto');
    storage.set(storageKeys.salah.manualCityId, 'makkah');
    expect(prayerCountryCode()).toBeUndefined();
  });
});
