// The tajweed colour runs of one page as drawable items (ADR 0121 Part B). Pure: no picture is recorded here
// (recordTajweedPicture does that). The run subpaths are in the page's own units, as the ink is, so a run takes the matrix
// of the word it belongs to exactly when the page is laid out (zoom or spread); printed, every run takes the identity.
import type { SvgMushafTajweedRun } from '@/core/mushaf-pack';

import { buildRunsPath, type PlacedPath, type TajweedGroup } from './page-picture';
import { matrixOf, type PageLayout, type WordUnit } from './rewrap-layout';
import { IDENTITY, type Matrix } from './svg-page-model';
import type { TqpDecoded } from './tqp-decoder';
import type { SubpathTable } from './tqp-subpaths';

type PlacedWord = { unit: WordUnit; matrix: Matrix };

/**
 * The items of a page's colour runs, one group per colour in colour order. With no layout (printed), a colour's runs are one
 * path under the identity. With a layout, each run is drawn under the matrix of its word, the placed word unit whose surah and
 * ayah match and whose `position … position + covers − 1` holds the run's position. A run with no placed word is left out.
 */
export function tajweedItems(
  decoded: TqpDecoded,
  table: SubpathTable,
  runs: readonly SvgMushafTajweedRun[],
  layout: PageLayout | null,
): TajweedGroup[] {
  if (layout === null) {
    const byColour = new Map<number, { first: number; count: number }[]>();
    for (const run of runs) {
      byColour.set(run.colour, [...(byColour.get(run.colour) ?? []), { count: run.count, first: run.first }]);
    }
    return sortedGroups(byColour).map(([colour, group]) => ({
      colour,
      items: [{ matrix: IDENTITY, path: buildRunsPath(decoded, table, group) }],
    }));
  }

  const words = wordsByAyah(layout);
  const byColour = new Map<number, PlacedPath[]>();
  for (const run of runs) {
    const word = (words.get(`${run.surah}:${run.ayah}`) ?? []).find(
      ({ unit }) => unit.position <= run.position && run.position <= unit.position + unit.covers - 1,
    );
    if (word === undefined) {
      continue;
    }
    const item: PlacedPath = { matrix: word.matrix, path: buildRunsPath(decoded, table, [{ count: run.count, first: run.first }]) };
    byColour.set(run.colour, [...(byColour.get(run.colour) ?? []), item]);
  }
  return sortedGroups(byColour).map(([colour, items]) => ({ colour, items }));
}

/** The placed word units of a layout, by their `surah:ayah`, each with the matrix that places it. */
function wordsByAyah(layout: PageLayout): Map<string, PlacedWord[]> {
  const words = new Map<string, PlacedWord[]>();
  for (const placed of layout.placed) {
    if (!('box' in placed.unit)) {
      continue;
    }
    const key = `${placed.unit.surah}:${placed.unit.ayah}`;
    words.set(key, [...(words.get(key) ?? []), { matrix: matrixOf(placed), unit: placed.unit }]);
  }
  return words;
}

function sortedGroups<T>(byColour: Map<number, T>): [number, T][] {
  return [...byColour.entries()].sort(([left], [right]) => left - right);
}
