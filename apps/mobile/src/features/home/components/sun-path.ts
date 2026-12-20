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
 * `sky-night.svg` is taller (viewBox height 181.955) with its baseline at 155.955 instead of 150.386, on the same 92 pt
 * high, 141 pt wide arc. Drawn at its own height and shifted so the baselines meet, the day math places points on it.
 */
const NIGHT_VIEWBOX_HEIGHT = 181.955;
const NIGHT_BASE_SVG_Y = 155.955;
const ART_SCALE = SUN_ARC.artHeight / SUN_ARC.viewBoxHeight;
export const NIGHT_ART = {
  height: NIGHT_VIEWBOX_HEIGHT * ART_SCALE,
  top: SUN_ARC.artTop + (SUN_ARC.baseSvgY - NIGHT_BASE_SVG_Y) * ART_SCALE,
} as const;

type ElapsedStyle = { baseSvgY: number; from: string; fromOpacity: number; to: string; toOpacity: number; width: number };

const DAY_ELAPSED: ElapsedStyle = { baseSvgY: SUN_ARC.baseSvgY, from: '#E6C77E', fromOpacity: 0.25, to: '#F8DE9C', toOpacity: 1, width: 3 };
// The colours of the stroke the night art bakes in (paint1_linear), now drawn to «now» instead of fixed.
const NIGHT_ELAPSED: ElapsedStyle = { baseSvgY: NIGHT_BASE_SVG_Y, from: '#C9D6E2', fromOpacity: 0.15, to: '#EEF3F8', toOpacity: 0.9, width: 2.5 };

/** The arc's ellipse radii in SVG units (same for day and night art). */
const ARC_RX = SUN_ARC.centerSvgX - SUN_ARC.endInset;
const ARC_RY = Number((SUN_ARC.baseSvgY - SUN_ARC.apexSvgY).toFixed(2));

/**
 * Adds the elapsed stroke from the start end to «now» (frame «HomeV2», sky-asr.svg Vector_3 and its gradient). The art is
 * never mirrored, so in RTL the start end is the art's right end (x 296).
 */
function withElapsed(bare: string, fraction: number, rtl: boolean, style: ElapsedStyle): string {
  if (fraction <= 0) {
    return bare;
  }
  const angle = Math.PI * clamp01(fraction);
  const side = rtl ? 1 : -1;
  const startX = SUN_ARC.centerSvgX + side * ARC_RX;
  const x = (SUN_ARC.centerSvgX + side * ARC_RX * Math.cos(angle)).toFixed(2);
  const y = (style.baseSvgY - ARC_RY * Math.sin(angle)).toFixed(2);
  const path = `<path d="M${startX} ${style.baseSvgY} A${ARC_RX} ${ARC_RY} 0 0 ${rtl ? 0 : 1} ${x} ${y}" stroke-width="${style.width}" stroke-linecap="round" stroke="url(#elapsed)"/>`;
  const gradient = `<linearGradient id="elapsed" x1="${startX}" y1="0" x2="${x}" y2="0" gradientUnits="userSpaceOnUse"><stop stop-color="${style.from}" stop-opacity="${style.fromOpacity}"/><stop offset="1" stop-color="${style.to}" stop-opacity="${style.toOpacity}"/></linearGradient>`;
  return bare.replace('</g>', `${path}</g>`).replace('<defs>', `<defs>${gradient}`);
}

/** The day sky with the elapsed stroke drawn to «now». */
export function daySkyXml(bare: string, fraction: number, rtl: boolean): string {
  return withElapsed(bare, fraction, rtl, DAY_ELAPSED);
}

/**
 * The night sky with the moon placed by code: the art's baked moon glow (Vector_29), ring (Vector_33), fixed bright
 * stroke (Vector_31) and the dotted arc split around the baked moon (Vector_30) are removed; a whole dotted arc and the
 * elapsed stroke to «now» take their place, so the line always meets the moon.
 */
export function nightSkyXml(night: string, fraction: number, rtl: boolean): string {
  const bare = night.replace(/<path id="Vector_(29|30|31|33)"[^>]*\/>\n?/g, '');
  const dotted = `<path d="M${SUN_ARC.endInset} ${NIGHT_BASE_SVG_Y} A${ARC_RX} ${ARC_RY} 0 0 1 ${SUN_ARC.artWidth - SUN_ARC.endInset} ${NIGHT_BASE_SVG_Y}" stroke-width="1.4" stroke-linecap="round" stroke-dasharray="0.17 1.67" stroke="white" stroke-opacity="0.25"/>`;
  return withElapsed(bare.replace('</g>', `${dotted}</g>`), fraction, rtl, NIGHT_ELAPSED);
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
