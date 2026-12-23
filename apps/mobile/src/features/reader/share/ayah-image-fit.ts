// Every size here is in image pixels; the image is IMAGE_WIDTH wide (ADR 0120).
export const IMAGE_WIDTH = 1080;
export const MIN_IMAGE_HEIGHT = 1350; // 4:5
export const MAX_IMAGE_HEIGHT = 1920; // 9:16
export const QURAN_TEXT_SIZES = [64, 58, 52, 46, 41, 36] as const;
export const QURAN_LINE_HEIGHT = 2.05; // × font size
export const CARD_PADDING_X = 96;
export const CARD_PADDING_TOP = 96;
export const CARD_PADDING_BOTTOM = 80;
export const CARD_GAP = 44;
export const CAPTION_SIZE = 30;
/** The Taybah app icon on the card (frame AyahShareImageCard), in image px. Square, iOS-icon corners. */
export const LOGO_SIZE = 176;
export const LOGO_TOP = 64;
/** Corner radius as a fraction of LOGO_SIZE, close to the iOS app-icon squircle. */
export const LOGO_RADIUS = 0.22;
/**
 * Extra top padding when the logo is shown, so the ayat never run under it. The icon sits at LOGO_TOP; this keeps
 * about 32 px of air between the icon and the text.
 */
export const LOGO_CLEARANCE = LOGO_SIZE;
// The divider under the ayat (frame AyahShareImageCard): a line, a diamond and a line.
export const DIVIDER_LINE_WIDTH = 84;
export const DIVIDER_LINE_HEIGHT = 2.5;
export const DIVIDER_DIAMOND = 16;
export const DIVIDER_GAP = 22;
// The two art layers (frame AyahShareImageCard): the ornament corners, and the pattern tiled down a tall card.
export const ORNAMENT_SIZE = 430;
export const ORNAMENT_OFFSET = -140;
export const PATTERN_WIDTH = 1240;
export const PATTERN_OFFSET = -80;
/** The second pattern copy starts this far down, for images taller than PATTERN_TILE_LIMIT. */
export const PATTERN_TILE_TOP = 940;
export const PATTERN_TILE_LIMIT = 1100;

/** The next smaller Quran text size, or null at the smallest. */
export function nextTextSize(current: number): number | null {
  return QURAN_TEXT_SIZES.find((size) => size < current) ?? null;
}

/** Whether a card this tall (image px) fits the tallest image. */
export function fitsImage(height: number): boolean {
  return height <= MAX_IMAGE_HEIGHT;
}

/** Image px → layout points for a card drawn `width` points wide. */
export function toPoints(px: number, width: number): number {
  return (px * width) / IMAGE_WIDTH;
}

/** Layout points → image px. */
export function toImagePx(points: number, width: number): number {
  return (points * IMAGE_WIDTH) / width;
}
