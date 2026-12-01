// The full-height Mushaf page (ADR 0104 item 4, ADR 0090 item 18). Pure: no Skia, no I/O.
// The printed page is made taller: every unit keeps its printed x and size and moves down only, so the line slots spread
// evenly over the viewport. It returns a PageLayout, so taps, marks and the follow use the zoom path's geometry.
import type { Rect } from './region-geometry';
import {
  anchorOf,
  extentOf,
  regionsFrom,
  union,
  type LayoutInput,
  type PageLayout,
  type Placed,
  type RegionRects,
} from './rewrap-layout';
import type { WordBox } from '@/core/mushaf-pack';

const PRINTED_WIDTH = 345;
const PRINTED_HEIGHT = 550;

const moved = (rect: Rect, dy: number): Rect => ({ x0: rect.x0, x1: rect.x1, y0: rect.y0 + dy, y1: rect.y1 + dy });

/**
 * The printed page made taller: every unit keeps its printed x and size and moves down only, so the text fills
 * `unitsHeight` (page units; the printed page is 345 × 550). `centreOnly` (pages 1 and 2) moves everything by the same
 * amount, centring the page.
 */
export function spreadPage(input: LayoutInput, unitsHeight: number, centreOnly: boolean): PageLayout {
  const { words, blocks } = input;
  const extra = Math.max(0, unitsHeight - PRINTED_HEIGHT);
  const bandCache = new Map<number, { y0: number; y1: number }>();
  const bandOf = (line: number) => {
    const known = bandCache.get(line) ?? input.bands.get(line);
    if (known !== undefined) {
      return known;
    }
    const onLine = words.filter((word) => word.line === line).map((word) => word.box);
    const band = { y0: Math.min(...onLine.map((box) => box.y0)), y1: Math.max(...onLine.map((box) => box.y1)) };
    bandCache.set(line, band);
    return band;
  };
  const lineCentre = (line: number) => (bandOf(line).y0 + bandOf(line).y1) / 2;
  const blockCentre = (bounds: Rect) => (bounds.y0 + bounds.y1) / 2;

  const lineNumbers = [...new Set(words.map((word) => word.line))].sort((a, b) => bandOf(a).y0 - bandOf(b).y0 || a - b);
  const centres = [...lineNumbers.map(lineCentre), ...blocks.map((block) => blockCentre(block.bounds))];
  const first = Math.min(...centres);
  const last = Math.max(...centres);
  const span = last - first;
  const dy = (c: number) =>
    centreOnly || !(span >= 1e-9) ? extra / 2 : first + ((c - first) * (span + extra)) / span - c;
  const lineDy = new Map(lineNumbers.map((line) => [line, dy(lineCentre(line))]));

  const placed: Placed[] = [];
  for (const word of words) {
    placed.push({ cx: (word.box.x0 + word.box.x1) / 2, cy: lineCentre(word.line), dx: 0, dy: lineDy.get(word.line)!, scale: 1, unit: word });
  }
  for (const block of blocks) {
    const cy = blockCentre(block.bounds);
    placed.push({ cx: (block.bounds.x0 + block.bounds.x1) / 2, cy, dx: 0, dy: dy(cy), scale: 1, unit: block });
  }
  for (const hizb of input.hizbs ?? []) {
    const anchor = anchorOf(hizb, words);
    const cy = blockCentre(hizb.bounds);
    placed.push({
      cx: (hizb.bounds.x0 + hizb.bounds.x1) / 2,
      cy,
      dx: 0,
      dy: anchor === null ? dy(cy) : lineDy.get(anchor.line)!,
      scale: 1,
      unit: hizb,
    });
  }

  const wordRects = new Map<string, WordBox>();
  const regionRects: RegionRects = new Map();
  const lines = lineNumbers.map((line, k) => {
    const shift = lineDy.get(line)!;
    const band = bandOf(line);
    const record = { wordRects: [] as WordBox[], y0: band.y0 + shift, y1: band.y1 + shift };
    for (const word of words) {
      if (word.line !== line) {
        continue;
      }
      const box = moved(word.box, shift);
      for (let p = 0; p < word.covers; p += 1) {
        const wordBox: WordBox = { ayah: word.ayah, line: k, position: word.position + p, surah: word.surah, ...box };
        wordRects.set(`${word.surah}:${word.ayah}:${word.position + p}`, wordBox);
        record.wordRects.push(wordBox);
      }
      const key = `${word.surah}:${word.ayah}`;
      const entry = regionRects.get(key) ?? { ayah: word.ayah, byLine: new Map<number, Rect>(), surah: word.surah };
      const rect = moved(extentOf(word), shift);
      const current = entry.byLine.get(k);
      entry.byLine.set(k, current === undefined ? rect : union(current, rect));
      regionRects.set(key, entry);
    }
    return record;
  });

  return {
    lines,
    placed,
    regions: regionsFrom(regionRects, input.continuing),
    unitsHeight: Math.max(PRINTED_HEIGHT, unitsHeight),
    unitsWidth: PRINTED_WIDTH,
    wordRect: (surah, ayah, position) => wordRects.get(`${surah}:${ayah}:${position}`) ?? null,
  };
}
