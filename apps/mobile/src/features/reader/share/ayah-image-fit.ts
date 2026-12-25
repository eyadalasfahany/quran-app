// Every size here is in image pixels (ADR 0120).

/** The two image shapes the reader picks from (ADR 0120 item 14), in the order the picker lists them. */
export const SHARE_SHAPES = ['portrait', 'landscape'] as const;
export type ShareShape = (typeof SHARE_SHAPES)[number];
export const DEFAULT_SHARE_SHAPE: ShareShape = 'portrait';

export type ShareShapeSpec = {
  /** The PNG's exact size. */
  width: number;
  height: number;
  /** Quran text sizes to try, largest first. */
  textSizes: readonly number[];
  paddingX: number;
  logoSize: number;
  logoTop: number;
  /** Drawn width of the girih pattern. In the wide image one larger copy covers it all, so no seam shows. */
  patternWidth: number;
};

export const SHARE_SHAPE_SPECS: Record<ShareShape, ShareShapeSpec> = {
  portrait: { width: 1080, height: 1920, textSizes: [76, 70, 64, 58, 52, 46, 41, 36], paddingX: 96, logoSize: 176, logoTop: 96, patternWidth: 1240 },
  landscape: { width: 1920, height: 1080, textSizes: [76, 70, 64, 58, 52, 46, 41, 36, 32, 28], paddingX: 140, logoSize: 128, logoTop: 56, patternWidth: 2100 },
};

/** Pixel-grid rounding of the laid-out card: a card this much over its image still fits it. */
const HEIGHT_TOLERANCE = 2;
export const QURAN_LINE_HEIGHT = 2.05; // × font size
export const CARD_PADDING_TOP = 96;
export const CARD_PADDING_BOTTOM = 80;
export const CARD_GAP = 44;
export const CAPTION_SIZE = 30;
/** Corner radius of the Taybah app icon as a fraction of its size, close to the iOS app-icon squircle. */
export const LOGO_RADIUS = 0.22;
/** Air between the icon and the ayat, so the text never runs under it. */
export const LOGO_GAP = 32;
// The divider under the ayat (frame AyahShareImageCard): a line, a diamond and a line.
export const DIVIDER_LINE_WIDTH = 84;
export const DIVIDER_LINE_HEIGHT = 2.5;
export const DIVIDER_DIAMOND = 16;
export const DIVIDER_GAP = 22;
// The two art layers (frame AyahShareImageCard): the ornament corners, and the pattern tiled down a tall card.
export const ORNAMENT_SIZE = 430;
export const ORNAMENT_OFFSET = -140;
export const PATTERN_OFFSET = -80;
/** The second pattern copy starts this far down, for images taller than PATTERN_TILE_LIMIT. */
export const PATTERN_TILE_TOP = 940;
export const PATTERN_TILE_LIMIT = 1100;

/** The next smaller Quran text size, or null at the smallest. */
export function nextTextSize(current: number, shape: ShareShape): number | null {
  return SHARE_SHAPE_SPECS[shape].textSizes.find((size) => size < current) ?? null;
}

/** Whether a card this tall (image px) fits the shape's image. */
export function fitsImage(height: number, shape: ShareShape): boolean {
  return height <= SHARE_SHAPE_SPECS[shape].height + HEIGHT_TOLERANCE;
}

/** Image px → layout points for a card drawn `width` points wide. */
export function toPoints(px: number, width: number, shape: ShareShape): number {
  return (px * width) / SHARE_SHAPE_SPECS[shape].width;
}

/** Layout points → image px. */
export function toImagePx(points: number, width: number, shape: ShareShape): number {
  return (points * SHARE_SHAPE_SPECS[shape].width) / width;
}
