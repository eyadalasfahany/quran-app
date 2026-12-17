import type { PrayerTimesOutput } from '@/features/salah/data/prayer-times';

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Sky art box and the dashed arc inside `sky-asr*.svg` (viewBox 0 0 310 176.386). The art is drawn at this size and
 * centred in the path; points map through the same transform so they sit on the stroke (frame «HomeV2»).
 */
export const SUN_ARC = {
  artHeight: 176.4,
  artTop: -38.4,
  artWidth: 310,
  /** SVG Y of the arc apex (noon). */
  apexSvgY: 58.3856,
  /** SVG Y of both baseline ends. */
  baseSvgY: 150.386,
  /** SVG X of the arc centre. */
  centerSvgX: 155,
  /** SVG X inset of each end from the art's left/right (ends at 14 and 296). */
  endInset: 14,
  viewBoxHeight: 176.386,
} as const;

export type SunPhase = 'day' | 'night';
export type SunPosition = { phase: SunPhase; fraction: number };
export type SunTimes = Pick<PrayerTimesOutput, 'fajr' | 'maghrib' | 'sunrise'>;

function clamp01(value: number): number {
  return Math.min(Math.max(value, 0), 1);
}

function fractionBetween(now: number, start: number, end: number): number {
  return clamp01((now - start) / (end - start));
}

/** Left edge of the centred 310 pt sky art inside a path of `pathWidth`. */
export function sunSkyLeft(pathWidth: number): number {
  return (pathWidth - SUN_ARC.artWidth) / 2;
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
 * A point on the painted arc for `fraction` (0 at the start end, 1 at the finish end), in path coordinates.
 * `x` is from the start edge, so Arabic (start on the right) and English share the same math.
 */
export function sunArcPoint(fraction: number, pathWidth: number): { x: number; y: number } {
  const angle = Math.PI * clamp01(fraction);
  const rx = SUN_ARC.centerSvgX - SUN_ARC.endInset;
  const ry = SUN_ARC.baseSvgY - SUN_ARC.apexSvgY;
  const svgX = SUN_ARC.centerSvgX - rx * Math.cos(angle);
  const svgY = SUN_ARC.baseSvgY - ry * Math.sin(angle);
  const scaleY = SUN_ARC.artHeight / SUN_ARC.viewBoxHeight;
  return {
    x: sunSkyLeft(pathWidth) + svgX,
    y: SUN_ARC.artTop + svgY * scaleY,
  };
}

/**
 * The day sky with the elapsed stroke drawn from the start end to «now» (frame «HomeV2», sky-asr.svg Vector_3 and its
 * gradient). The art is never mirrored, so in RTL the start end is the art's right end (x 296).
 */
export function daySkyXml(bare: string, fraction: number, rtl: boolean): string {
  if (fraction <= 0) {
    return bare;
  }
  const rx = SUN_ARC.centerSvgX - SUN_ARC.endInset;
  const ry = SUN_ARC.baseSvgY - SUN_ARC.apexSvgY;
  const angle = Math.PI * clamp01(fraction);
  const side = rtl ? 1 : -1;
  const startX = SUN_ARC.centerSvgX + side * rx;
  const x = (SUN_ARC.centerSvgX + side * rx * Math.cos(angle)).toFixed(2);
  const y = (SUN_ARC.baseSvgY - ry * Math.sin(angle)).toFixed(2);
  const path = `<path d="M${startX} ${SUN_ARC.baseSvgY} A${rx} ${Number(ry.toFixed(2))} 0 0 ${rtl ? 0 : 1} ${x} ${y}" stroke-width="3" stroke-linecap="round" stroke="url(#elapsed)"/>`;
  const gradient = `<linearGradient id="elapsed" x1="${startX}" y1="0" x2="${x}" y2="0" gradientUnits="userSpaceOnUse"><stop stop-color="#E6C77E" stop-opacity="0.25"/><stop offset="1" stop-color="#F8DE9C"/></linearGradient>`;
  return bare.replace('</g>', `${path}</g>`).replace('<defs>', `<defs>${gradient}`);
}

/**
 * Where a prayer instant sits on the arc that runs from `from` to `to` (sunrise to Maghrib by day, Maghrib to Fajr by
 * night, across midnight), or null when it falls outside the arc.
 */
export function arcFractionOf(at: Date, from: Date, to: Date): number | null {
  const start = from.getTime();
  let end = to.getTime();
  let t = at.getTime();
  if (end <= start) {
    end += DAY_MS;
  }
  if (t < start) {
    t += DAY_MS;
  }
  return t >= start && t <= end ? (t - start) / (end - start) : null;
}
