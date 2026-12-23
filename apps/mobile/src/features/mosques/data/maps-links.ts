import { Linking, Platform } from 'react-native';

import type { NearbyMosque } from './nearby-mosques';

export type MapsApp = 'apple' | 'google';

/** Driving directions from the reader's current location. The name labels the destination. */
export function appleMapsUrl(mosque: NearbyMosque): string {
  const point = `${mosque.lat},${mosque.lng}`;
  const destination = mosque.name ? `${encodeURIComponent(mosque.name)}@${point}` : point;
  return `http://maps.apple.com/?daddr=${destination}&dirflg=d`;
}

/** Driving directions. Omitting the origin makes Google Maps start from the current location. */
export function googleMapsUrl(mosque: NearbyMosque): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${mosque.lat},${mosque.lng}&travelmode=driving`;
}

/** Maps apps this phone can open for the point. A missing app is left out. */
export async function mapsAppsFor(mosque: NearbyMosque): Promise<MapsApp[]> {
  if (Platform.OS === 'ios') {
    // Apple Maps is always there. Google opens by https, so we never probe comgooglemaps://
    // (that probe crashes until the native build lists the scheme).
    return ['apple', 'google'];
  }
  try {
    return (await Linking.canOpenURL(googleMapsUrl(mosque))) ? ['google'] : [];
  } catch {
    return [];
  }
}

export function openMapsApp(app: MapsApp, mosque: NearbyMosque): void {
  const url = app === 'apple' ? appleMapsUrl(mosque) : googleMapsUrl(mosque);
  Linking.openURL(url).catch(() => undefined);
}
