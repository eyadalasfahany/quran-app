import type { ShareCardPalette } from '@quran/design-tokens';
import type { ViewStyle } from 'react-native';

/** The hairline around a background swatch (frame AyahShareImage, «الخلفية» row). Not a theme colour. */
export const SWATCH_HAIRLINE = 'rgba(19, 35, 31, 0.14)';

/** The gold ring around the chosen swatch (frame AyahShareImage: `0 0 0 3px #fffdf8, 0 0 0 5px #a07c33`). */
export const SWATCH_RING = '#a07c33';

/** The soft shadow under the preview card (frame AyahShareImage). */
export const PREVIEW_SHADOW = '0 20px 40px -12px rgba(19, 35, 31, 0.32)';

/**
 * A palette's background: one colour, or a gradient at the palette's angle when it has two (ADR 0120 item 5).
 * The card and the swatches draw the same background.
 */
export function paletteBackground(palette: ShareCardPalette): ViewStyle {
  const [first, second] = palette.background;
  if (second === undefined) {
    return { backgroundColor: first };
  }
  const [from, to] = palette.stops ?? [0, 100];
  return {
    backgroundColor: first,
    backgroundImage: `linear-gradient(${palette.angle}deg, ${first} ${from}%, ${second} ${to}%)`,
  };
}
