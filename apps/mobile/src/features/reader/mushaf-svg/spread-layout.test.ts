// Synthetic pages only: FIXTURE — not artwork. Words, blocks and bands are invented numbers.
import type { BlockUnit, HizbUnit, LayoutInput, WordUnit } from './rewrap-layout';
import { spreadPage } from './spread-layout';

const EPS = 1e-6;

/** The printed band of a line: 36.3 units tall, centred at 20 + 36.3 × line (20, 56.3, 92.6, …). */
const bandOf = (line: number) => ({ y0: 1.85 + line * 36.3, y1: 38.15 + line * 36.3 });

/** A band-aligned word. Ayah defaults to 1; position is the word's own. */
function word(
  position: number,
  line: number,
  x0: number,
  x1: number,
  extra: Partial<Pick<WordUnit, 'surah' | 'ayah' | 'covers' | 'mark' | 'sajda'>> = {},
): WordUnit {
  const band = bandOf(line);
  return {
    ayah: 1,
    box: { x0, x1, y0: band.y0, y1: band.y1 },
    covers: 1,
    line,
    mark: null,
    position,
    runs: [{ count: 1, first: position, loose: false }],
    sajda: null,
    surah: 1,
    ...extra,
  };
}

function page(words: WordUnit[], extra: Partial<LayoutInput> = {}): LayoutInput {
  const lines = [...new Set(words.map((item) => item.line))];
  return { bands: new Map(lines.map((line) => [line, bandOf(line)])), blocks: [], words, ...extra };
}

/** Two words on each of lines 0, 1 and 2 (ayahs 1 to 3, one per line). */
const threeLines = (): WordUnit[] =>
  [0, 1, 2].flatMap((line) => [
    word(1, line, 200, 300, { ayah: line + 1 }),
    word(2, line, 50, 190, { ayah: line + 1 }),
  ]);

/** A block between line 0 (centre 20) and line 1 (centre 56.3): its centre is 30. */
const BLOCK: BlockUnit = { bounds: { x0: 100, x1: 200, y0: 28, y1: 32 }, count: 1, first: 90 };

const dyOf = (layout: ReturnType<typeof spreadPage>, unit: unknown) => layout.placed.find((item) => item.unit === unit)!.dy;

describe('spreadPage (synthetic pages)', () => {
  it('only moves units down, never sideways or scaled, and places each unit once', () => {
    const words = threeLines();
    const hizb: HizbUnit = { ayah: 2, bounds: { x0: 310, x1: 330, y0: 50, y1: 62 }, count: 1, first: 80, surah: 1 };
    const input = page(words, { blocks: [BLOCK], hizbs: [hizb] });
    const layout = spreadPage(input, 580, false);
    expect(layout.placed).toHaveLength(words.length + 1 + 1);
    for (const unit of [...words, BLOCK, hizb]) {
      expect(layout.placed.filter((item) => item.unit === unit)).toHaveLength(1);
    }
    for (const item of layout.placed) {
      expect(item.dx).toBe(0);
      expect(item.scale).toBe(1);
    }
    expect(layout.unitsWidth).toBe(345);
    expect(layout.unitsHeight).toBe(580);
  });

  it('gives all words of a line one dy, and spreads the line slots evenly from the first line to the last', () => {
    const words = threeLines();
    const layout = spreadPage(page(words), 580, false);
    const byLine = [0, 1, 2].map((line) => words.filter((item) => item.line === line).map((item) => dyOf(layout, item)));
    for (const dys of byLine) {
      expect(new Set(dys).size).toBe(1);
    }
    expect(byLine[0]![0]).toBeCloseTo(0, 6);
    expect(byLine[1]![0]).toBeCloseTo(15, 6);
    expect(byLine[2]![0]).toBeCloseTo(30, 6);
  });

  it('moves a block between two lines by the slot of its own centre', () => {
    const layout = spreadPage(page(threeLines(), { blocks: [BLOCK] }), 580, false);
    // Centres 20 … 92.6 spread to 20 … 122.6: the block's centre 30 maps to 20 + 10 × 102.6 / 72.6.
    expect(dyOf(layout, BLOCK)).toBeCloseTo((10 * 102.6) / 72.6 - 10, 6);
  });

  it('moves a hizb with its anchor word line', () => {
    const words = threeLines();
    const hizb: HizbUnit = { ayah: 3, bounds: { x0: 310, x1: 330, y0: 0, y1: 12 }, count: 1, first: 80, surah: 1 };
    const layout = spreadPage(page(words, { hizbs: [hizb] }), 580, false);
    expect(dyOf(layout, hizb)).toBeCloseTo(30, 6);
  });

  it('moves every unit by half the extra height on pages 1 and 2 (centreOnly)', () => {
    const layout = spreadPage(page(threeLines(), { blocks: [BLOCK] }), 580, true);
    for (const item of layout.placed) {
      expect(item.dy).toBeCloseTo(15, 6);
    }
  });

  it('moves nothing when the height is not above the printed page', () => {
    const layout = spreadPage(page(threeLines(), { blocks: [BLOCK] }), 500, false);
    for (const item of layout.placed) {
      expect(item.dy).toBe(0);
    }
    expect(layout.unitsHeight).toBe(550);
  });

  it('gives the lines, word rectangles and regions their printed rectangles moved by the line dy', () => {
    const mark = { bounds: { x0: 30, x1: 45, y0: 60, y1: 75 }, count: 1, first: 70 };
    const words = [
      word(1, 0, 200, 300),
      word(2, 0, 50, 190, { covers: 2 }),
      word(1, 1, 200, 300, { ayah: 2 }),
      word(2, 1, 50, 190, { ayah: 2, mark }),
      word(1, 2, 50, 300, { ayah: 3 }),
    ];
    const layout = spreadPage(page(words), 580, false);
    expect(layout.lines).toHaveLength(3);
    expect(layout.lines[1]!.y0).toBeCloseTo(bandOf(1).y0 + 15, 6);
    expect(layout.lines[1]!.y1).toBeCloseTo(bandOf(1).y1 + 15, 6);
    expect(layout.lines[0]!.wordRects).toHaveLength(3);
    expect(layout.wordRect(1, 1, 2)).toEqual({ ayah: 1, line: 0, position: 2, surah: 1, ...words[1]!.box });
    expect(layout.wordRect(1, 1, 3)).toEqual({ ayah: 1, line: 0, position: 3, surah: 1, ...words[1]!.box });
    const moved = layout.wordRect(1, 2, 1)!;
    expect(moved.line).toBe(1);
    expect(moved.y0).toBeCloseTo(bandOf(1).y0 + 15, 6);
    expect(layout.wordRect(1, 9, 1)).toBeNull();
    const region = layout.regions.find((item) => item.verseKey === '1:2')!;
    expect(region.lines).toHaveLength(1);
    expect(region.bounds.x0).toBe(30);
    expect(region.bounds.x1).toBe(300);
    expect(region.bounds.y0).toBeCloseTo(bandOf(1).y0 + 15, 6);
    expect(region.bounds.y1).toBeCloseTo(75 + 15, 6);
    expect(region.bounds.y0).toBeLessThanOrEqual(mark.bounds.y0 + 15 + EPS);
    expect(region.bounds.y1).toBeGreaterThanOrEqual(mark.bounds.y1 + 15 - EPS);
    expect(layout.regions.map((item) => item.verseKey)).toEqual(['1:1', '1:2', '1:3']);
  });
});
