import { parse, type JsxAST } from 'react-native-svg';

const cache = new Map<string, JsxAST | null>();

/**
 * The art's SVG parsed once per session (a level's art is about 135 KB; parsing it took about 35 ms on every map mount and
 * again for every crisp redraw). Keyed by the source, so each level and theme is parsed the first time it is drawn.
 */
export function parsedArt(xml: string): JsxAST | null {
  let ast = cache.get(xml);
  if (ast === undefined) {
    ast = parse(xml);
    cache.set(xml, ast);
  }
  return ast;
}

export type ArtFrame = { x: number; y: number; width: number; height: number };

const frames = new Map<string, ArtFrame>();

/**
 * The art's own viewBox (x, y, width, height): the map's content area. Read from the bundled art, not the pack, so the pins
 * line up with the art an app ships even under an older pack. The region's origin is negative: the art runs past the place
 * coordinates on every side (ADR 0091 amendment), and those coordinates stay as they were.
 */
export function artFrame(xml: string): ArtFrame {
  let frame = frames.get(xml);
  if (frame === undefined) {
    const parts = /<svg[^>]*\sviewBox="([^"]+)"/.exec(xml)?.[1]?.trim().split(/[\s,]+/).map(Number) ?? [];
    const [x = NaN, y = NaN, width = NaN, height = NaN] = parts;
    if (parts.length !== 4 || ![x, y, width, height].every(Number.isFinite) || width <= 0 || height <= 0) {
      throw new Error('Seerah map art has no usable viewBox');
    }
    frame = { height, width, x, y };
    frames.set(xml, frame);
  }
  return frame;
}
