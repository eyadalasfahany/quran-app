import { buildRiwayahGroups, type RiwayahVerse as PackVerse } from '@/core/riwayah-text';

import { hafsKeyOfPage, pageKeyOfHafs } from './riwayah-verse';
import type { RiwayahRowSource } from './reading-window';

// FIXTURE placeholders, not Quran text. Surah 2: riwayah 1 merges Hafs 1-2, riwayah 2 is Hafs 3, riwayah 252 is Hafs 254,
// riwayah 253 and 254 split Hafs 255. Surah 1: Hafs 1:1 is unnumbered (no group), Hafs 2 is riwayah 1.
function pack(surah: number, ayah: number, hafsFirst: number, hafsLast: number): PackVerse {
  return { ayah, hafsFirst, hafsLast, hafsWords: [], juz: 1, mark: ` ﴿${ayah}﴾`, page: 1, surah, text: `نص تجريبي ${surah}-${ayah}` };
}

const WARSH: PackVerse[] = [
  pack(1, 1, 2, 2),
  pack(1, 2, 3, 3),
  pack(2, 1, 1, 2),
  pack(2, 2, 3, 3),
  pack(2, 252, 254, 254),
  pack(2, 253, 255, 255),
  pack(2, 254, 255, 255),
];
const SHUBAH: PackVerse[] = [pack(2, 1, 1, 1), pack(2, 2, 2, 2), pack(2, 255, 255, 255)];

function sourceOf(verses: PackVerse[], failing = false): RiwayahRowSource {
  return {
    face: 'FIXTURE_FACE',
    groups: (surah) => {
      if (failing) {
        throw new Error('unreadable');
      }
      return buildRiwayahGroups(verses.filter((verse) => verse.surah === surah));
    },
    surahAyahCount: () => null,
  };
}

describe('hafsKeyOfPage', () => {
  it('maps a merged riwayah ayah to the first Hafs ayah of its group', () => {
    expect(hafsKeyOfPage(sourceOf(WARSH), 'warsh', '2:1')).toBe('2:1');
    expect(hafsKeyOfPage(sourceOf(WARSH), 'warsh', '2:2')).toBe('2:3');
  });

  it('maps both halves of a split to the one Hafs ayah', () => {
    expect(hafsKeyOfPage(sourceOf(WARSH), 'warsh', '2:253')).toBe('2:255');
    expect(hafsKeyOfPage(sourceOf(WARSH), 'warsh', '2:254')).toBe('2:255');
  });

  it('returns the key unchanged for Hafs, when the text is not ready, and when it cannot be read', () => {
    expect(hafsKeyOfPage(sourceOf(WARSH), 'hafs', '2:253')).toBe('2:253');
    expect(hafsKeyOfPage(undefined, 'warsh', '2:253')).toBe('2:253');
    expect(hafsKeyOfPage(sourceOf(WARSH, true), 'warsh', '2:253')).toBe('2:253');
  });

  it('returns the key unchanged for a key that is not surah:ayah', () => {
    expect(hafsKeyOfPage(sourceOf(WARSH), 'warsh', 'x')).toBe('x');
  });
});

describe('pageKeyOfHafs', () => {
  it('maps a Hafs ayah to the first riwayah ayah of its group', () => {
    expect(pageKeyOfHafs(sourceOf(WARSH), 'warsh', '2:3')).toBe('2:2');
    expect(pageKeyOfHafs(sourceOf(WARSH), 'warsh', '2:2')).toBe('2:1');
  });

  it('maps a Hafs ayah of a split to the riwayah ayah that starts it, which is not the inverse of hafsKeyOfPage', () => {
    expect(pageKeyOfHafs(sourceOf(WARSH), 'warsh', '2:255')).toBe('2:253');
    expect(hafsKeyOfPage(sourceOf(WARSH), 'warsh', pageKeyOfHafs(sourceOf(WARSH), 'warsh', '2:255'))).toBe('2:255');
  });

  it('keeps Hafs 1:1 unnumbered in Warsh (no group covers it)', () => {
    expect(pageKeyOfHafs(sourceOf(WARSH), 'warsh', '1:1')).toBe('1:1');
  });

  it('returns the key unchanged for Hafs, when the text is not ready, and when it cannot be read', () => {
    expect(pageKeyOfHafs(sourceOf(WARSH), 'hafs', '2:255')).toBe('2:255');
    expect(pageKeyOfHafs(undefined, 'warsh', '2:255')).toBe('2:255');
    expect(pageKeyOfHafs(sourceOf(WARSH, true), 'warsh', '2:255')).toBe('2:255');
  });

  it('keeps Shu\'bah one to one', () => {
    expect(pageKeyOfHafs(sourceOf(SHUBAH), 'shubah', '2:255')).toBe('2:255');
    expect(hafsKeyOfPage(sourceOf(SHUBAH), 'shubah', '2:255')).toBe('2:255');
  });
});
