/**
 * How a riwayah's ayahs meet the app's Hafs verse ids (ADR 0100). Everything in the app is keyed by Hafs verses, so a
 * riwayah ayah is drawn in the group of the Hafs ayahs it covers: one Hafs ayah = one riwayah ayah nearly always, 2:1 in
 * Warsh and Qalun covers Hafs 1-2, and Hafs 255 holds 253 and 254. Pure: no storage, no pack.
 */

/** One riwayah ayah as the pack stores it. `hafsWords[i]` is 0, or `(hafsAyah - hafsFirst) * 1000 + hafsWordPosition`. */
export type RiwayahVerse = {
  surah: number;
  ayah: number;
  text: string;
  mark: string;
  page: number;
  juz: number;
  hafsFirst: number;
  hafsLast: number;
  hafsWords: readonly number[];
};

export type RiwayahGroupAyah = {
  number: number;
  text: string;
  mark: string;
  hafsFirst: number;
  hafsWords: readonly number[];
};

/** The smallest set of riwayah ayahs that covers a run of Hafs ayahs. */
export type RiwayahGroup = {
  hafsFirst: number;
  hafsLast: number;
  ayahs: RiwayahGroupAyah[];
};

/** The Hafs ayah and word position one spelled-as-Hafs word stands for. */
export type HafsWordRef = { index: number; hafsAyah: number; position: number };

/**
 * Merges the riwayah ayahs of one surah into groups: two ayahs share a group when their Hafs ranges overlap, transitively.
 * An ayah whose Hafs range is missing or empty (Fatiha 1:1 in Warsh and Qalun, the unnumbered basmala) joins no group.
 * Groups come back in Hafs order, their ayahs in riwayah order.
 */
export function buildRiwayahGroups(verses: readonly RiwayahVerse[]): RiwayahGroup[] {
  const mapped = verses
    .filter((verse) => verse.hafsFirst >= 1 && verse.hafsLast >= verse.hafsFirst)
    .slice()
    .sort((a, b) => a.hafsFirst - b.hafsFirst || a.hafsLast - b.hafsLast || a.ayah - b.ayah);

  const groups: RiwayahGroup[] = [];
  for (const verse of mapped) {
    const current = groups[groups.length - 1];
    const ayah: RiwayahGroupAyah = {
      number: verse.ayah,
      text: verse.text,
      mark: verse.mark,
      hafsFirst: verse.hafsFirst,
      hafsWords: verse.hafsWords,
    };
    if (current !== undefined && verse.hafsFirst <= current.hafsLast) {
      current.hafsLast = Math.max(current.hafsLast, verse.hafsLast);
      current.ayahs.push(ayah);
    } else {
      groups.push({ hafsFirst: verse.hafsFirst, hafsLast: verse.hafsLast, ayahs: [ayah] });
    }
  }
  for (const group of groups) {
    group.ayahs.sort((a, b) => a.number - b.number);
  }
  return groups;
}

/** The group that holds a Hafs ayah of the same surah, or undefined when no riwayah ayah covers it. */
export function groupOf(groups: readonly RiwayahGroup[], hafsAyah: number): RiwayahGroup | undefined {
  return groups.find((group) => hafsAyah >= group.hafsFirst && hafsAyah <= group.hafsLast);
}

/** The Hafs ayahs a group covers, in order. */
export function hafsAyahsOf(group: RiwayahGroup): number[] {
  const numbers: number[] = [];
  for (let hafsAyah = group.hafsFirst; hafsAyah <= group.hafsLast; hafsAyah += 1) {
    numbers.push(hafsAyah);
  }
  return numbers;
}

/** The riwayah's own ayah numbers of a group: `[253, 254]` for a split, `[1, 2]` for a merge, `[5]` otherwise. */
export function riwayahNumbersOf(group: RiwayahGroup): number[] {
  return group.ayahs.map((ayah) => ayah.number);
}

/** The words of one riwayah ayah that are spelled as in Hafs, with the Hafs ayah and position each one stands for. */
export function hafsWordRefs(ayah: RiwayahGroupAyah): HafsWordRef[] {
  const refs: HafsWordRef[] = [];
  ayah.hafsWords.forEach((value, index) => {
    if (value === 0) {
      return;
    }
    refs.push({
      index,
      hafsAyah: ayah.hafsFirst + Math.floor(value / 1000),
      position: value % 1000,
    });
  });
  return refs;
}
