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
