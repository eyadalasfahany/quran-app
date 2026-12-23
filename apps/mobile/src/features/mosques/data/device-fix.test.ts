import * as Location from 'expo-location';

import { readDeviceFix } from './device-fix';

describe('readDeviceFix', () => {
  beforeEach(() => {
    jest.mocked(Location.getForegroundPermissionsAsync).mockReset();
    jest.mocked(Location.requestForegroundPermissionsAsync).mockReset();
    jest.mocked(Location.getCurrentPositionAsync).mockReset();
    jest.mocked(Location.getLastKnownPositionAsync).mockReset();
    jest.mocked(Location.getLastKnownPositionAsync).mockResolvedValue(null);
  });

  it('uses the last known position without waiting for a new fix', async () => {
    jest.mocked(Location.getForegroundPermissionsAsync).mockResolvedValue({ status: Location.PermissionStatus.GRANTED } as never);
    jest.mocked(Location.getLastKnownPositionAsync).mockResolvedValue({ coords: { latitude: 30.1, longitude: 31.2 } } as never);

    await expect(readDeviceFix()).resolves.toEqual({ kind: 'ready', fix: { lat: 30.1, lng: 31.2 } });
    expect(Location.getCurrentPositionAsync).not.toHaveBeenCalled();
    expect(Location.getLastKnownPositionAsync).toHaveBeenCalledWith({ maxAge: 300_000 });
  });

  it('returns the GPS fix when location is allowed', async () => {
    jest.mocked(Location.getForegroundPermissionsAsync).mockResolvedValue({ status: Location.PermissionStatus.GRANTED } as never);
    jest.mocked(Location.getCurrentPositionAsync).mockResolvedValue({ coords: { latitude: 30.05, longitude: 31.49 } } as never);

    await expect(readDeviceFix()).resolves.toEqual({ kind: 'ready', fix: { lat: 30.05, lng: 31.49 } });
    expect(Location.requestForegroundPermissionsAsync).not.toHaveBeenCalled();
  });

  it('asks once when permission is still undecided, then reads the fix', async () => {
    jest.mocked(Location.getForegroundPermissionsAsync).mockResolvedValue({ status: Location.PermissionStatus.UNDETERMINED } as never);
    jest.mocked(Location.requestForegroundPermissionsAsync).mockResolvedValue({ status: Location.PermissionStatus.GRANTED } as never);
    jest.mocked(Location.getCurrentPositionAsync).mockResolvedValue({ coords: { latitude: 30, longitude: 31 } } as never);

    await expect(readDeviceFix()).resolves.toEqual({ kind: 'ready', fix: { lat: 30, lng: 31 } });
  });

  it('does not ask on a quiet read', async () => {
    jest.mocked(Location.getForegroundPermissionsAsync).mockResolvedValue({ status: Location.PermissionStatus.UNDETERMINED } as never);

    await expect(readDeviceFix({ ask: false })).resolves.toEqual({ kind: 'denied' });
    expect(Location.requestForegroundPermissionsAsync).not.toHaveBeenCalled();
  });

  it('gives up on a position that never comes, and stops the watch it started', async () => {
    jest.useFakeTimers();
    try {
      const remove = jest.fn();
      let started: (value: { remove: () => void }) => void = () => undefined;
      jest.mocked(Location.getForegroundPermissionsAsync).mockResolvedValue({ status: Location.PermissionStatus.GRANTED } as never);
      jest.mocked(Location.getCurrentPositionAsync).mockReturnValue(new Promise(() => undefined));
      jest.mocked(Location.watchPositionAsync).mockReturnValueOnce(new Promise((resolve) => { started = resolve; }) as never);

      const result = readDeviceFix();
      await jest.advanceTimersByTimeAsync(20_000);
      await expect(result).resolves.toEqual({ kind: 'unavailable' });

      // The watch is ready only after the timeout.
      started({ remove });
      await jest.advanceTimersByTimeAsync(0);
      expect(remove).toHaveBeenCalledTimes(1);
    } finally {
      jest.useRealTimers();
    }
  });

  it('returns null when permission is refused', async () => {
    jest.mocked(Location.getForegroundPermissionsAsync).mockResolvedValue({ status: Location.PermissionStatus.DENIED } as never);
    jest.mocked(Location.requestForegroundPermissionsAsync).mockResolvedValue({ status: Location.PermissionStatus.DENIED } as never);

    await expect(readDeviceFix()).resolves.toEqual({ kind: 'denied' });
    expect(Location.getCurrentPositionAsync).not.toHaveBeenCalled();
  });

  it('says the position is unavailable when permission is on but no fix arrives', async () => {
    jest.mocked(Location.getForegroundPermissionsAsync).mockResolvedValue({ status: Location.PermissionStatus.GRANTED } as never);
    jest.mocked(Location.getCurrentPositionAsync).mockResolvedValue(null as never);

    await expect(readDeviceFix()).resolves.toEqual({ kind: 'unavailable' });
  });
});
