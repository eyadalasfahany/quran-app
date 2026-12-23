import { qiblaBearing } from '@/features/salah/data/prayer-times';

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

/** Great-circle distance in metres. */
export function metresBetween(a: MapPoint, b: MapPoint): number {
  const radians = Math.PI / 180;
  const h =
    Math.sin(((b.lat - a.lat) * radians) / 2) ** 2 +
    Math.cos(a.lat * radians) * Math.cos(b.lat * radians) * Math.sin(((b.lng - a.lng) * radians) / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

const LINE_STEPS = 32;

/**
 * The great circle from the reader to the Kaaba. Two points alone would be a straight line on the flat map, which leaves
 * the reader in another direction than the qibla (about 40° off in New York). Points are closest together near the reader.
 */
export function qiblaLine(origin: MapPoint): MapPoint[] {
  const bearing = qiblaBearing(origin);
  const distance = metresBetween(origin, KAABA);
  const between = Array.from({ length: LINE_STEPS - 1 }, (_, index) =>
    pointAlongBearing(origin, bearing, distance * ((index + 1) / LINE_STEPS) ** 2),
  );
  return [origin, ...between, KAABA];
}
