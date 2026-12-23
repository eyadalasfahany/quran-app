import { buildRiwayahGroups, type RiwayahVerse as PackVerse } from '@/core/riwayah-text';

import { riwayahGroupText } from '../riwayah-drawing';
import { riwayahDisplayRange, riwayahImageParts, riwayahImageText, riwayahUnitOf } from './riwayah-share';

// FIXTURE placeholders, not Quran text. Riwayah ayah 1 merges Hafs 1-2; riwayah 2 and 3 split Hafs 3; riwayah 4 is Hafs 4.
function pack(ayah: number, hafsFirst: number, hafsLast: number): PackVerse {
  return {
    ayah,
    hafsFirst,
    hafsLast,
    hafsWords: [],
    juz: 1,
    mark: ` ﴿FIXTURE ${ayah}﴾`,
    page: 1,
    surah: 1,
    text: `FIXTURE text ${ayah}`,
  };
}

const groups = buildRiwayahGroups([pack(1, 1, 2), pack(2, 3, 3), pack(3, 3, 3), pack(4, 4, 4)]);

describe('riwayah share helpers (ADR 0100)', () => {
  it('joins the selected groups as the reading rows draw them: each ayah with its mark, groups by one space', () => {
    expect(riwayahImageText(groups.slice(0, 2))).toBe(`${riwayahGroupText(groups[0]!)} ${riwayahGroupText(groups[1]!)}`);
    expect(riwayahImageText([groups[1]!])).toBe('FIXTURE text 2 ﴿FIXTURE 2﴾ FIXTURE text 3 ﴿FIXTURE 3﴾');
  });

  it('gives one part per riwayah ayah, with its text and its own mark as stored', () => {
    expect(riwayahImageParts([groups[1]!])).toEqual([
      { marker: ' ﴿FIXTURE 2﴾', text: 'FIXTURE text 2' },
      { marker: ' ﴿FIXTURE 3﴾', text: 'FIXTURE text 3' },
    ]);
  });

  it('numbers a range of groups by the riwayah ayah numbers (2–3 for the split), not by Hafs', () => {
    expect(riwayahDisplayRange(groups, { end: 2, start: 2 })).toEqual({ end: 3, start: 2 });
    expect(riwayahDisplayRange(groups, { end: 1, start: 1 })).toEqual({ end: 1, start: 1 });
  });

  it('starts on the group that holds the tapped Hafs ayah, and on the first group when none does', () => {
    expect(riwayahUnitOf(groups, 2)).toBe(1);
    expect(riwayahUnitOf(groups, 3)).toBe(2);
    expect(riwayahUnitOf(groups, 99)).toBe(1);
  });
});
