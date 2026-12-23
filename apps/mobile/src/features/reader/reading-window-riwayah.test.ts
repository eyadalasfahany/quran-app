import { openReaderTestContent } from '../../../jest/reader-test-db';
import type { RiwayahGroup } from '@/core/riwayah-text';

import { anchorRowIndex, buildReadingRows, rowHoldsVerse, type RiwayahRowSource } from './reading-window';

// FIXTURE riwayah groups over the real Hafs verse ids (placeholders, not Quran text). Surah 1: 1:1 has no group (the
// unnumbered basmala), 1:2 and 1:3 merge into one riwayah ayah, 1:4 is one ayah. Surah 2: 2:1 and 2:2 merge, and Hafs 2:3
// holds riwayah ayahs 2 and 3 (a split).
function group(hafsFirst: number, hafsLast: number, numbers: number[]): RiwayahGroup {
  return {
    hafsFirst,
    hafsLast,
    ayahs: numbers.map((number) => ({ number, text: `FIXTURE ${number}`, mark: `M${number}`, hafsFirst, hafsWords: [] })),
  };
}

const fixtureGroups: Record<number, RiwayahGroup[]> = {
  1: [group(2, 3, [1]), group(4, 4, [2])],
  2: [group(1, 2, [1]), group(3, 3, [2, 3])],
};

const source: RiwayahRowSource = {
  face: 'KFGQPCWarsh',
  surahAyahCount: () => 6214,
  groups: (surah) => fixtureGroups[surah] ?? [],
};

describe('reading rows of a riwayah', () => {
  it('draws one row per group, keyed by the group first Hafs verse', async () => {
    const { executor } = await openReaderTestContent();
    const rows = buildReadingRows(executor, 1, 10, source);
    const ayahRows = rows.filter((row) => row.type === 'ayah' && row.riwayah !== undefined);

    expect(ayahRows.map((row) => row.key)).toEqual(['1:2', '1:4', '2:1', '2:3']);
  });

  it('gives no numbered row to the unnumbered basmala of Fatiha 1:1, draws a bismillah row, and keeps its header', async () => {
    const { executor } = await openReaderTestContent();
    const rows = buildReadingRows(executor, 1, 2, source);

    expect(rows.some((row) => row.type === 'ayah' && row.key === '1:1')).toBe(false);
    expect(rows[0]).toMatchObject({ type: 'surah-header', chapter: { id: 1 } });
    expect(anchorRowIndex(rows, '1:1')).toBe(0);
    // The unnumbered basmala is drawn as a bismillah row, without a number.
    expect(rows.some((row) => row.type === 'bismillah')).toBe(true);
  });

  it('merges two riwayah ayahs into one row that holds both Hafs verses', async () => {
    const { executor } = await openReaderTestContent();
    const rows = buildReadingRows(executor, 1, 4, source);
    const merged = rows.find((row) => row.type === 'ayah' && row.key === '1:2');

    expect(merged?.type === 'ayah' && merged.riwayah).toMatchObject({ numbers: [1], hafsFirst: 2, hafsLast: 3, face: 'KFGQPCWarsh' });
    expect(anchorRowIndex(rows, '1:3')).toBe(rows.indexOf(merged!));
    expect(rowHoldsVerse(merged!, '1:2')).toBe(true);
    expect(rowHoldsVerse(merged!, '1:4')).toBe(false);
  });

  it('splits one Hafs verse into a row with the riwayah numbers of both halves', async () => {
    const { executor } = await openReaderTestContent();
    const rows = buildReadingRows(executor, 8, 10, source);
    const split = rows.find((row) => row.type === 'ayah' && row.key === '2:3');

    expect(split?.type === 'ayah' && split.riwayah?.numbers).toEqual([2, 3]);
    expect(rows.filter((row) => row.type === 'ayah' && row.key === '2:3')).toHaveLength(1);
  });

  it('keeps the Hafs rows when there is no riwayah source', async () => {
    const { executor } = await openReaderTestContent();
    const rows = buildReadingRows(executor, 1, 4);
    const ayahRows = rows.filter((row) => row.type === 'ayah');

    expect(ayahRows.map((row) => row.key)).toEqual(['1:1', '1:2', '1:3', '1:4']);
    expect(ayahRows.every((row) => row.type === 'ayah' && row.riwayah === undefined)).toBe(true);
  });
});
