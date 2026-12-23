import { resetSkiaCalls, skiaCalls } from '../../../../jest/skia-mock';
import { tajweedFixturePage1 } from '../../../../jest/svg-mushaf-tajweed-pack-fixture';
import type { SvgMushafTajweedRun } from '@/core/mushaf-pack';

import { toSkMatrix } from './page-picture';
import { tajweedItems } from './tajweed-layer';
import type { PageLayout, Placed, WordUnit } from './rewrap-layout';
import { IDENTITY } from './svg-page-model';
import { decodeTqp } from './tqp-decoder';
import { splitSubpaths } from './tqp-subpaths';

jest.mock('@shopify/react-native-skia', () => jest.requireActual('../../../../jest/skia-mock'));

// A tiny decoded page (FIXTURE geometry, not artwork): subpath 0 a triangle, subpath 1 a segment.
const decoded = decodeTqp(tajweedFixturePage1());
const table = splitSubpaths(decoded);

const run = (overrides: Partial<SvgMushafTajweedRun>): SvgMushafTajweedRun => ({
  ayah: 1,
  colour: 0,
  count: 1,
  first: 0,
  position: 1,
  surah: 1,
  ...overrides,
});

function word(position: number, covers = 1, ayah = 1): WordUnit {
  return {
    ayah,
    box: { x0: 0, x1: 10, y0: 0, y1: 10 },
    covers,
    keep: null,
    line: 1,
    mark: null,
    position,
    runs: [],
    sajda: null,
    surah: 1,
  } as unknown as WordUnit;
}

function placed(unit: WordUnit, dx: number): Placed {
  return { cx: 5, cy: 5, dx, dy: 0, scale: 1, unit };
}

function layoutOf(...placedItems: Placed[]): PageLayout {
  return { lines: [], placed: placedItems, regions: [], unitsHeight: 550, unitsWidth: 345, wordRect: () => null };
}

beforeEach(() => resetSkiaCalls());

describe('tajweedItems: printed (no layout)', () => {
  it('gives each colour one item with all its runs under the identity matrix, in colour order', () => {
    const groups = tajweedItems(decoded, table, [run({ colour: 3, first: 1 }), run({ colour: 0, first: 0 })], null);

    expect(groups.map((group) => group.colour)).toEqual([0, 3]);
    expect(groups.map((group) => group.items.length)).toEqual([1, 1]);
    expect(groups[0]!.items[0]!.matrix).toEqual(IDENTITY);
    expect(groups[1]!.items[0]!.matrix).toEqual(IDENTITY);
  });

  it('builds each colour path from its own runs (the subpaths on the 1/32 grid)', () => {
    tajweedItems(decoded, table, [run({ colour: 0, first: 0 })], null);

    // Subpath 0 starts at its M; the only grid move is absolute (0, 0), and the scale is 1/32.
    expect(skiaCalls.find((call) => call.op === 'moveTo')).toEqual({ op: 'moveTo', x: 0, y: 0 });
    expect(skiaCalls.filter((call) => call.op === 'addPath').at(-1)!.matrix).toEqual(toSkMatrix([1 / 32, 0, 0, 1 / 32, 0, 0]));
  });

  it('is empty for a page without runs', () => {
    expect(tajweedItems(decoded, table, [], null)).toEqual([]);
  });
});

describe('tajweedItems: laid out (zoom or spread)', () => {
  it('draws each run under the matrix of the placed word its position falls in', () => {
    const layout = layoutOf(placed(word(1, 2), 4), placed(word(3), 9));

    const groups = tajweedItems(
      decoded,
      table,
      [run({ colour: 2, first: 0, position: 2 }), run({ colour: 2, first: 1, position: 3 })],
      layout,
    );

    expect(groups).toHaveLength(1);
    expect(groups[0]!.colour).toBe(2);
    // Position 2 is covered by the word at position 1 (covers 2), position 3 by the word at position 3: two matrices.
    expect(groups[0]!.items.map((item) => item.matrix)).toEqual([
      [1, 0, 0, 1, 4, 0],
      [1, 0, 0, 1, 9, 0],
    ]);
  });

  it('leaves out a run whose word is not placed on the page', () => {
    const layout = layoutOf(placed(word(1), 0));

    const groups = tajweedItems(decoded, table, [run({ ayah: 7, first: 0 })], layout);

    expect(groups).toEqual([]);
  });

  it('matches only the run of the same ayah', () => {
    const layout = layoutOf(placed(word(1, 1, 1), 0), placed(word(1, 1, 2), 30));

    const groups = tajweedItems(decoded, table, [run({ ayah: 2, first: 0, position: 1 })], layout);

    expect(groups[0]!.items[0]!.matrix).toEqual([1, 0, 0, 1, 30, 0]);
  });

  it('ignores placed units that are not words (blocks and hizb ornaments)', () => {
    const block = { bounds: { x0: 0, x1: 1, y0: 0, y1: 1 }, count: 1, first: 0 };
    const layout = layoutOf({ cx: 0, cy: 0, dx: 0, dy: 0, scale: 1, unit: block as unknown as WordUnit });

    expect(tajweedItems(decoded, table, [run({ first: 0 })], layout)).toEqual([]);
  });
});
