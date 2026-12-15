import type { PrayerTimesOutput } from '@/features/salah/data/prayer-times';

const DAY_MS = 24 * 60 * 60 * 1000;

// The arc in a 138 pt sun path (frame «HomeV2»): its ends sit 34 pt in from each edge, at baseY, and its top at apexY.
export const SUN_ARC = { apexY: 20, baseY: 112, inset: 34 } as const;

export type SunPhase = 'day' | 'night';
export type SunPosition = { phase: SunPhase; fraction: number };
export type SunTimes = Pick<PrayerTimesOutput, 'fajr' | 'maghrib' | 'sunrise'>;

function clamp01(value: number): number {
  return Math.min(Math.max(value, 0), 1);
}

function fractionBetween(now: number, start: number, end: number): number {
  return clamp01((now - start) / (end - start));
}

/**
 * Where «now» sits on the sun path. Day runs from sunrise to Maghrib. Night runs from Maghrib to the next Fajr (today's
 * Fajr plus a day), or after midnight from the previous Maghrib to today's Fajr. The fraction is clamped to 0–1.
 */
export function sunPosition(now: Date, times: SunTimes): SunPosition {
  const t = now.getTime();
  const fajr = times.fajr.getTime();
  const maghrib = times.maghrib.getTime();

  if (t >= maghrib) {
    return { phase: 'night', fraction: fractionBetween(t, maghrib, fajr + DAY_MS) };
  }
  if (t < fajr) {
    return { phase: 'night', fraction: fractionBetween(t, maghrib - DAY_MS, fajr) };
  }
  return { phase: 'day', fraction: fractionBetween(t, times.sunrise.getTime(), maghrib) };
}

/**
 * A point on the arc for `fraction` (0 at the start end, 1 at the finish end), in a box `width` wide. `x` is measured
 * from the start edge, so the same point serves Arabic (start on the right) and English (start on the left).
 */
export function sunArcPoint(fraction: number, width: number): { x: number; y: number } {
  const angle = Math.PI * clamp01(fraction);
  const radiusX = width / 2 - SUN_ARC.inset;
  const radiusY = SUN_ARC.baseY - SUN_ARC.apexY;
  return {
    x: width / 2 - radiusX * Math.cos(angle),
    y: SUN_ARC.baseY - radiusY * Math.sin(angle),
  };
}
