import { renderHook } from '@testing-library/react-native';

import { buildRiwayahGroups, type RiwayahVerse as PackVerse } from '@/core/riwayah-text';

import { groupOfNumber, riwayahStepKeys, riwayahVerseOf, useRiwayahVerse, type RiwayahNumbering, type ShownRiwayahVerse } from './riwayah-verse';
import type { RiwayahRowSource } from './reading-window';

// FIXTURE placeholders, not Quran text. Surah 2 holds the Warsh and Qalun cases: riwayah ayah 1 merges Hafs 1-2, riwayah
// ayah 2 is Hafs 3, riwayah 252 is Hafs 254, and riwayah 253 and 254 split Hafs 255. Surah 1 holds the Fatiha case: Hafs
// 1:1 is unnumbered, so no group covers it. The Shu'bah case is one to one.
function pack(surah: number, ayah: number, hafsFirst: number, hafsLast: number): PackVerse {
  return {
    surah,
    ayah,
    text: `نص تجريبي ${surah}-${ayah}`,
    mark: ` ﴿نص ${ayah}﴾`,
    page: 1,
    juz: 1,
    hafsFirst,
    hafsLast,
    hafsWords: [],
  };
}

const WARSH_SURAH_2: PackVerse[] = [pack(2, 1, 1, 2), pack(2, 2, 3, 3), pack(2, 252, 254, 254), pack(2, 253, 255, 255), pack(2, 254, 255, 255)];
const WARSH_SURAH_1: PackVerse[] = [pack(1, 1, 2, 2), pack(1, 2, 3, 3)];
const SHUBAH_SURAH_2: PackVerse[] = [pack(2, 1, 1, 1), pack(2, 2, 2, 2), pack(2, 3, 3, 3)];

function sourceOf(verses: PackVerse[], read: () => void = () => {}): RiwayahRowSource {
  return {
    surahAyahCount: () => null,
    face: 'FIXTURE_FACE',
    groups: (surah) => {
      read();
      return buildRiwayahGroups(verses.filter((verse) => verse.surah === surah));
    },
  };
}

// The hook reads the shown riwayah's source; each test sets it.
const mockShown: { source: RiwayahRowSource | undefined } = { source: undefined };
jest.mock('./riwayah-reading', () => ({
  useShownRiwayahText: () => ({ missingKey: null, source: mockShown.source }),
}));

const joiner = ' و';
const format = (value: number) => String(value);

function verseFor(
  source: RiwayahRowSource | undefined,
  surah: number,
  ayah: number,
  shown: 'shubah' | 'warsh' | 'qalun' | 'hafs' | 'duri',
  numbering: RiwayahNumbering = 'hafs',
) {
  return riwayahVerseOf({ ayah, formatNumber: format, joiner, numbering, shown, source, surah });
}

describe('riwayahVerseOf', () => {
  it('returns null for Hafs, whatever the source', () => {
    expect(verseFor(sourceOf(SHUBAH_SURAH_2), 2, 1, 'hafs')).toBeNull();
  });

  it('returns null for a riwayah whose text is not ready (no source)', () => {
    expect(verseFor(undefined, 2, 1, 'warsh')).toBeNull();
  });

  it('returns null for a riwayah with no text pack in the app', () => {
    expect(verseFor(sourceOf(SHUBAH_SURAH_2), 2, 1, 'duri')).toBeNull();
  });

  it('draws Shu\'bah one to one, with the riwayah text and the Hafs numbers', () => {
    const verse = verseFor(sourceOf(SHUBAH_SURAH_2), 2, 2, 'shubah');
    expect(verse).not.toBeNull();
    expect(verse?.face).toBe('FIXTURE_FACE');
    expect(verse?.riwayahKey).toBe('shubah');
    expect(verse?.numbers).toEqual([2]);
    expect(verse?.hafsNumbers).toEqual([2]);
    expect(verse?.numberLabel).toBe('2');
    expect(verse?.text).toBe('نص تجريبي 2-2 ﴿نص 2﴾');
    expect(verse?.plainText).toBe('نص تجريبي 2-2');
  });

  it('merges two Hafs ayahs into one Warsh ayah (2:1 covers Hafs 1-2)', () => {
    const verse = verseFor(sourceOf(WARSH_SURAH_2), 2, 2, 'warsh');
    expect(verse?.group.hafsFirst).toBe(1);
    expect(verse?.group.hafsLast).toBe(2);
    expect(verse?.numbers).toEqual([1]);
    expect(verse?.hafsNumbers).toEqual([1, 2]);
    expect(verse?.numberLabel).toBe('1');
  });

  it('splits one Hafs ayah over two Warsh ayahs (253 and 254 are Hafs 255)', () => {
    const verse = verseFor(sourceOf(WARSH_SURAH_2), 2, 255, 'warsh');
    expect(verse?.numbers).toEqual([253, 254]);
    expect(verse?.hafsNumbers).toEqual([255]);
    expect(verse?.numberLabel).toBe('253–254');
    expect(verse?.text).toBe('نص تجريبي 2-253 ﴿نص 253﴾ نص تجريبي 2-254 ﴿نص 254﴾');
  });

  it('shifts a later Warsh ayah (252 is Hafs 254)', () => {
    const verse = verseFor(sourceOf(WARSH_SURAH_2), 2, 254, 'warsh');
    expect(verse?.numbers).toEqual([252]);
    expect(verse?.hafsNumbers).toEqual([254]);
  });

  it('gives null for Fatiha 1:1 in Warsh, which is unnumbered', () => {
    expect(verseFor(sourceOf(WARSH_SURAH_1), 1, 1, 'warsh')).toBeNull();
  });

  it('draws Fatiha 1:2 in Warsh with its own number', () => {
    const verse = verseFor(sourceOf(WARSH_SURAH_1), 1, 2, 'warsh');
    expect(verse?.numbers).toEqual([1]);
  });

  it('gives null when the groups of a surah cannot be read (a read error draws Hafs)', () => {
    const broken: RiwayahRowSource = {
      surahAyahCount: () => null,
      face: 'FIXTURE_FACE',
      groups: () => {
        throw new Error('FIXTURE read error');
      },
    };
    expect(verseFor(broken, 2, 1, 'warsh')).toBeNull();
  });

  it('gives null when the groups are null (the surah draws Hafs)', () => {
    const none: RiwayahRowSource = { surahAyahCount: () => null, face: 'FIXTURE_FACE', groups: () => null };
    expect(verseFor(none, 2, 1, 'qalun')).toBeNull();
  });
});

describe('useRiwayahVerse', () => {
  it('returns the riwayah verse for the shown riwayah', async () => {
    mockShown.source = sourceOf(WARSH_SURAH_2);
    const view = await renderHook(() => useRiwayahVerse(2, 255, 'warsh'));
    const verse = view.result.current as ShownRiwayahVerse | null;
    expect(verse?.numbers).toEqual([253, 254]);
  });

  it('returns null for Hafs and for a riwayah that is not ready', async () => {
    mockShown.source = sourceOf(WARSH_SURAH_2);
    expect((await renderHook(() => useRiwayahVerse(2, 255, 'hafs'))).result.current).toBeNull();
    mockShown.source = undefined;
    expect((await renderHook(() => useRiwayahVerse(2, 255, 'warsh'))).result.current).toBeNull();
  });

  it('never throws into render: a read error gives null', async () => {
    mockShown.source = {
      surahAyahCount: () => null,
      face: 'FIXTURE_FACE',
      groups: () => {
        throw new Error('FIXTURE read error');
      },
    };
    expect((await renderHook(() => useRiwayahVerse(2, 1, 'warsh'))).result.current).toBeNull();
  });
});

describe('riwayah numbering (ADR 0100)', () => {
  const groupsOf = (verses: PackVerse[]) => buildRiwayahGroups(verses);
  // Riwayah 1 merges Hafs 2-3; riwayah 2 is Hafs 4; riwayah 3 and 4 split Hafs 5; riwayah 5 is Hafs 6.
  const groups = groupsOf([pack(1, 1, 2, 3), pack(1, 2, 4, 4), pack(1, 3, 5, 5), pack(1, 4, 5, 5), pack(1, 5, 6, 6)]);
  const source: RiwayahRowSource = { face: 'FIXTURE_FACE', groups: () => groups, surahAyahCount: () => null };

  it('a riwayah number resolves to the first Hafs ayah of its group (Warsh 5 is Hafs 6, not 5)', () => {
    expect(verseFor(source, 1, 5, 'warsh', 'riwayah')).toMatchObject({ hafsAyah: 6, numbers: [5] });
    expect(verseFor(source, 1, 1, 'warsh', 'riwayah')).toMatchObject({ hafsAyah: 2, numbers: [1] });
  });

  it('a split: riwayah 3 and 4 both resolve to the one Hafs ayah 5, with both numbers', () => {
    expect(verseFor(source, 1, 3, 'warsh', 'riwayah')).toMatchObject({ hafsAyah: 5, numbers: [3, 4] });
    expect(verseFor(source, 1, 4, 'warsh', 'riwayah')).toMatchObject({ hafsAyah: 5, numbers: [3, 4] });
  });

  it('a Hafs key keeps Hafs numbering: Hafs 5 is the split group, and its hafsAyah is the key', () => {
    expect(verseFor(source, 1, 5, 'warsh', 'hafs')).toMatchObject({ hafsAyah: 5, numbers: [3, 4] });
  });

  it('a riwayah number no group holds gives null, so nothing from Hafs is drawn', () => {
    expect(verseFor(source, 1, 9, 'warsh', 'riwayah')).toBeNull();
  });

  it('groupOfNumber finds the group by the riwayah number', () => {
    expect(groupOfNumber(groups, 4)?.hafsFirst).toBe(5);
    expect(groupOfNumber(groups, 99)).toBeUndefined();
  });

  it('the stepper keys move by riwayah group, across the merge and the split', () => {
    expect(riwayahStepKeys(groups, 1, 1)).toEqual({ next: '1:2', previous: undefined });
    expect(riwayahStepKeys(groups, 1, 3)).toEqual({ next: '1:5', previous: '1:2' });
    expect(riwayahStepKeys(groups, 1, 4)).toEqual({ next: '1:5', previous: '1:2' });
    expect(riwayahStepKeys(groups, 1, 9)).toEqual({ next: undefined, previous: undefined });
  });
});
