const EARTH_RADIUS_M = 6_371_000;

export type MapPoint = { lat: number; lng: number };

/** Al-Masjid al-Haram. Same point the prayer screen uses for the qibla bearing. */
export const KAABA: MapPoint = { lat: 21.4225, lng: 39.8262 };

/** A point `distanceM` from `origin` along `bearingDegrees` (0 is north, clockwise). */
export function pointAlongBearing(origin: MapPoint, bearingDegrees: number, distanceM: number): MapPoint {
  const bearing = (bearingDegrees * Math.PI) / 180;
  const lat1 = (origin.lat * Math.PI) / 180;
  const lng1 = (origin.lng * Math.PI) / 180;
  const delta = distanceM / EARTH_RADIUS_M;
  const lat2 = Math.asin(Math.sin(lat1) * Math.cos(delta) + Math.cos(lat1) * Math.sin(delta) * Math.cos(bearing));
  const lng2 =
    lng1 +
    Math.atan2(
      Math.sin(bearing) * Math.sin(delta) * Math.cos(lat1),
      Math.cos(delta) - Math.sin(lat1) * Math.sin(lat2),
    );
  return { lat: (lat2 * 180) / Math.PI, lng: (((lng2 * 180) / Math.PI + 540) % 360) - 180 };
}

/** The reader's position and the Kaaba, so the line ends at al-Masjid al-Haram. */
export function qiblaLine(origin: MapPoint): [MapPoint, MapPoint] {
  return [origin, KAABA];
}
