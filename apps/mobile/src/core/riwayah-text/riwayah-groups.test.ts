import { buildRiwayahGroups, groupOf, hafsAyahsOf, hafsWordRefs, riwayahNumbersOf, type RiwayahVerse } from './riwayah-groups';

// FIXTURE verses: placeholder text, Hafs ranges only. Nothing here is Quran text.
function verse(ayah: number, hafsFirst: number, hafsLast: number, hafsWords: number[] = []): RiwayahVerse {
  return { surah: 2, ayah, text: `FIXTURE ${ayah}`, mark: `M${ayah}`, page: 1, juz: 1, hafsFirst, hafsLast, hafsWords };
}

describe('buildRiwayahGroups', () => {
  it('makes one group per Hafs ayah when the numbers match', () => {
    const groups = buildRiwayahGroups([verse(1, 1, 1), verse(2, 2, 2), verse(3, 3, 3)]);
    expect(groups.map((group) => [group.hafsFirst, group.hafsLast, riwayahNumbersOf(group)])).toEqual([
      [1, 1, [1]],
      [2, 2, [2]],
      [3, 3, [3]],
    ]);
  });

  it('merges two riwayah ayahs that cover one Hafs range (Warsh 2:1 covers Hafs 1-2)', () => {
    const groups = buildRiwayahGroups([verse(1, 1, 2), verse(2, 3, 3)]);
    expect(groups.map((group) => [group.hafsFirst, group.hafsLast, riwayahNumbersOf(group)])).toEqual([
      [1, 2, [1]],
      [3, 3, [2]],
    ]);
  });

  it('splits one Hafs ayah into two riwayah ayahs as one group (Hafs 255 holds 253 and 254)', () => {
    const groups = buildRiwayahGroups([verse(253, 255, 255), verse(254, 255, 255), verse(255, 256, 256)]);
    expect(groups).toHaveLength(2);
    expect(riwayahNumbersOf(groups[0]!)).toEqual([253, 254]);
    expect(groups[0]!.hafsFirst).toBe(255);
    expect(riwayahNumbersOf(groups[1]!)).toEqual([255]);
  });

  it('joins a chain of overlapping ranges into one group', () => {
    const groups = buildRiwayahGroups([verse(1, 1, 2), verse(2, 2, 3), verse(3, 3, 3)]);
    expect(groups).toHaveLength(1);
    expect(groups[0]!.hafsLast).toBe(3);
    expect(riwayahNumbersOf(groups[0]!)).toEqual([1, 2, 3]);
  });

  it('shifts: a riwayah ayah that starts one Hafs ayah later keeps its own group', () => {
    const groups = buildRiwayahGroups([verse(1, 1, 1), verse(2, 3, 4), verse(3, 5, 5)]);
    expect(groups.map((group) => [group.hafsFirst, group.hafsLast])).toEqual([
      [1, 1],
      [3, 4],
      [5, 5],
    ]);
  });

  it('leaves an unnumbered basmala out of every group (Fatiha 1:1 in Warsh and Qalun)', () => {
    const groups = buildRiwayahGroups([verse(1, 0, 0), verse(2, 1, 2), verse(3, 3, 3)]);
    expect(groupOf(groups, 1)?.hafsFirst).toBe(1);
    expect(groups.some((group) => group.ayahs.some((ayah) => ayah.number === 1))).toBe(false);
  });

  it('returns no group for a Hafs ayah that no riwayah ayah covers', () => {
    const groups = buildRiwayahGroups([verse(1, 2, 2)]);
    expect(groupOf(groups, 1)).toBeUndefined();
    expect(groupOf(groups, 2)?.hafsFirst).toBe(2);
  });

  it('sorts a group\'s ayahs by riwayah number, whatever the input order', () => {
    const groups = buildRiwayahGroups([verse(254, 255, 255), verse(253, 255, 255)]);
    expect(riwayahNumbersOf(groups[0]!)).toEqual([253, 254]);
  });

  it('returns an empty list for a surah with no verses', () => {
    expect(buildRiwayahGroups([])).toEqual([]);
  });
});

describe('groupOf and hafsAyahsOf', () => {
  it('finds the group of any Hafs ayah it covers', () => {
    const groups = buildRiwayahGroups([verse(1, 1, 2), verse(2, 3, 3)]);
    expect(groupOf(groups, 2)?.ayahs[0]?.number).toBe(1);
    expect(groupOf(groups, 3)?.ayahs[0]?.number).toBe(2);
    expect(groupOf(groups, 4)).toBeUndefined();
  });

  it('lists the Hafs ayahs of a group in order', () => {
    const [group] = buildRiwayahGroups([verse(1, 1, 3)]);
    expect(hafsAyahsOf(group!)).toEqual([1, 2, 3]);
  });
});

describe('hafsWordRefs', () => {
  it('skips words that are not spelled as in Hafs and maps the rest to a Hafs ayah and position', () => {
    // FIXTURE values: word 0 is 0, word 1 is ayah offset 1 position 4 (Hafs ayah hafsFirst + 1, word 4).
    const [group] = buildRiwayahGroups([verse(2, 3, 4, [0, 1004, 0, 2001])]);
    const refs = hafsWordRefs(group!.ayahs[0]!);
    expect(refs).toEqual([
      { index: 1, hafsAyah: 4, position: 4 },
      { index: 3, hafsAyah: 5, position: 1 },
    ]);
  });

  it('returns no refs when no word is spelled as in Hafs', () => {
    const [group] = buildRiwayahGroups([verse(1, 1, 1, [0, 0])]);
    expect(hafsWordRefs(group!.ayahs[0]!)).toEqual([]);
  });
});
