import { Linking, Platform } from 'react-native';

import { appleMapsUrl, googleMapsUrl, mapsAppsFor } from './maps-links';

const mosque = { distanceM: 107, id: '1', lat: 30.059, lng: 31.492, name: 'مسجد بلال بن رباح' };

describe('maps links', () => {
  const originalOs = Platform.OS;

  afterEach(() => {
    Platform.OS = originalOs;
  });

  it('builds driving directions to the mosque from the current location', () => {
    expect(appleMapsUrl(mosque)).toBe(
      `http://maps.apple.com/?daddr=${encodeURIComponent('مسجد بلال بن رباح')}@30.059,31.492&dirflg=d`,
    );
    expect(googleMapsUrl(mosque)).toBe('https://www.google.com/maps/dir/?api=1&destination=30.059,31.492&travelmode=driving');
  });

  it('uses the coordinates alone when the mosque has no name', () => {
    const unnamed = { ...mosque, name: null };
    expect(appleMapsUrl(unnamed)).toBe('http://maps.apple.com/?daddr=30.059,31.492&dirflg=d');
  });

  it('offers Apple Maps and Google Maps on iOS without probing the Google app scheme', async () => {
    Platform.OS = 'ios';
    const canOpen = jest.spyOn(Linking, 'canOpenURL');
    await expect(mapsAppsFor(mosque)).resolves.toEqual(['apple', 'google']);
    expect(canOpen).not.toHaveBeenCalled();
  });

  it('offers Google Maps on Android when the link can open', async () => {
    Platform.OS = 'android';
    jest.spyOn(Linking, 'canOpenURL').mockResolvedValue(true);
    await expect(mapsAppsFor(mosque)).resolves.toEqual(['google']);
  });

  it('hides Google Maps on Android when the check fails', async () => {
    Platform.OS = 'android';
    jest.spyOn(Linking, 'canOpenURL').mockRejectedValue(new Error('cannot open'));
    await expect(mapsAppsFor(mosque)).resolves.toEqual([]);
  });
});
