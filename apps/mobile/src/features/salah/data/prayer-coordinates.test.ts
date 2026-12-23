import { storage, storageKeys } from '@/core/storage/mmkv';
import { writeSyncState } from '@/features/notifications/sync-state';

import { getCoordinates, setAutoLocation, setManualLocation } from './location';
import { AUTO_READ_INTERVAL_MS, AUTO_RETRY_INTERVAL_MS, resolvePrayerCoordinates, savedPrayerCoordinates } from './prayer-coordinates';

const mockPermission = { status: 'granted' };
jest.mock('./location', () => ({
  ...jest.requireActual<typeof import('./location')>('./location'),
  getCoordinates: jest.fn(),
  getLocationPermissionStatus: jest.fn(async () => mockPermission.status),
}));

const RIYADH = { lat: 24.7136, lng: 46.6753 };
const SAVED = '24.71,46.68';

describe('resolvePrayerCoordinates (ADR 0086)', () => {
  beforeEach(() => {
    storage.clearAll();
    jest.clearAllMocks();
    setAutoLocation();
  });

  it('saves a fresh automatic fix at two decimals and returns it as not stale', async () => {
    jest.mocked(getCoordinates).mockResolvedValueOnce(RIYADH);

    await expect(resolvePrayerCoordinates()).resolves.toEqual({ coords: RIYADH, stale: false });
    expect(storage.getString(storageKeys.salah.lastAutoCoords)).toBe('24.71,46.68');
  });

  it('never saves a manual city', async () => {
    setManualLocation({ id: 'makkah', lat: 21.4225, lng: 39.8262 });
    jest.mocked(getCoordinates).mockResolvedValueOnce({ lat: 21.4225, lng: 39.8262 });

    await resolvePrayerCoordinates();

    expect(storage.getString(storageKeys.salah.lastAutoCoords)).toBeUndefined();
  });

  it('with no fix, uses the saved automatic place and marks it stale', async () => {
    storage.set(storageKeys.salah.lastAutoCoords, SAVED);
    jest.mocked(getCoordinates).mockResolvedValueOnce(null);

    await expect(resolvePrayerCoordinates()).resolves.toEqual({ coords: { lat: 24.71, lng: 46.68 }, stale: true });
  });

  it('with no fix and nothing saved, falls back to the last prayer sync coordinates', async () => {
    writeSyncState(storageKeys.salah.notificationsSync, { day: '2026-11-09', timeZone: 'UTC', coordsKey: '21.42,39.83' });
    jest.mocked(getCoordinates).mockResolvedValueOnce(null);

    await expect(resolvePrayerCoordinates()).resolves.toEqual({ coords: { lat: 21.42, lng: 39.83 }, stale: true });
  });

  it('with nothing anywhere, returns null and not stale', async () => {
    jest.mocked(getCoordinates).mockResolvedValueOnce(null);

    await expect(resolvePrayerCoordinates()).resolves.toEqual({ coords: null, stale: false });
  });

  describe('asks the phone rarely', () => {
    const START = new Date(2026, 11, 23, 8, 0).getTime();

    beforeEach(() => {
      jest.useFakeTimers().setSystemTime(START);
      mockPermission.status = 'granted';
      jest.mocked(getCoordinates).mockResolvedValue(RIYADH);
    });

    afterEach(() => {
      jest.mocked(getCoordinates).mockReset();
      jest.useRealTimers();
      jest.restoreAllMocks();
    });

    it('opening the app again and again within 6 hours never reads the location', async () => {
      await resolvePrayerCoordinates();
      expect(getCoordinates).toHaveBeenCalledTimes(1);
      for (let open = 1; open < 6; open += 1) {
        jest.setSystemTime(START + open * 60 * 60 * 1000);
        await expect(resolvePrayerCoordinates({ foreground: true })).resolves.toEqual({
          coords: { lat: 24.71, lng: 46.68 },
          stale: false,
        });
      }
      expect(getCoordinates).toHaveBeenCalledTimes(1);

      jest.setSystemTime(START + AUTO_READ_INTERVAL_MS);
      await resolvePrayerCoordinates();
      expect(getCoordinates).toHaveBeenCalledTimes(2);
    });

    it('reads at once when the person asks, or chooses the current place again', async () => {
      await resolvePrayerCoordinates();
      await resolvePrayerCoordinates({ force: true });
      expect(getCoordinates).toHaveBeenCalledTimes(2);
      setAutoLocation();
      await resolvePrayerCoordinates();
      expect(getCoordinates).toHaveBeenCalledTimes(3);
    });

    it('reads at once in a new time zone', async () => {
      await resolvePrayerCoordinates();
      const read = JSON.parse(storage.getString(storageKeys.salah.lastAutoRead) ?? '{}') as Record<string, unknown>;
      storage.set(storageKeys.salah.lastAutoRead, JSON.stringify({ ...read, timeZone: 'Antarctica/Troll' }));
      await resolvePrayerCoordinates();
      expect(getCoordinates).toHaveBeenCalledTimes(2);
    });

    it('after a read with no fix, uses the saved place marked stale and tries again an hour later', async () => {
      storage.set(storageKeys.salah.lastAutoCoords, SAVED);
      jest.mocked(getCoordinates).mockResolvedValue(null);
      await resolvePrayerCoordinates();
      await expect(resolvePrayerCoordinates()).resolves.toEqual({ coords: { lat: 24.71, lng: 46.68 }, stale: true });
      expect(getCoordinates).toHaveBeenCalledTimes(1);
      jest.setSystemTime(START + AUTO_RETRY_INTERVAL_MS);
      await resolvePrayerCoordinates();
      expect(getCoordinates).toHaveBeenCalledTimes(2);
    });

    it('the passive last position does not delay the next real read', async () => {
      await resolvePrayerCoordinates({ lastKnownOnly: true });
      await resolvePrayerCoordinates();
      expect(getCoordinates).toHaveBeenCalledTimes(2);
    });

    it('does not use the recent place once permission is taken away', async () => {
      await resolvePrayerCoordinates();
      mockPermission.status = 'denied';
      jest.mocked(getCoordinates).mockResolvedValue(null);
      await expect(resolvePrayerCoordinates()).resolves.toEqual({ coords: { lat: 24.71, lng: 46.68 }, stale: true });

      // Allowed again in Settings after the last read grew old: read at once, not an hour later.
      jest.setSystemTime(START + AUTO_READ_INTERVAL_MS);
      await resolvePrayerCoordinates();
      mockPermission.status = 'granted';
      jest.mocked(getCoordinates).mockResolvedValue(RIYADH);
      await expect(resolvePrayerCoordinates()).resolves.toEqual({ coords: RIYADH, stale: false });
    });
  });

  it('savedPrayerCoordinates prefers the saved place over the last sync, and never reads a fix', () => {
    writeSyncState(storageKeys.salah.notificationsSync, { day: '2026-11-09', timeZone: 'UTC', coordsKey: '21.42,39.83' });
    storage.set(storageKeys.salah.lastAutoCoords, SAVED);

    expect(savedPrayerCoordinates()).toEqual({ lat: 24.71, lng: 46.68 });
    expect(getCoordinates).not.toHaveBeenCalled();

    storage.remove(storageKeys.salah.lastAutoCoords);
    expect(savedPrayerCoordinates()).toEqual({ lat: 21.42, lng: 39.83 });
  });
});
