import { buildRiwayahGroups, type RiwayahGroup, type RiwayahVerse as PackVerse } from '@/core/riwayah-text';

import type { WordRecord } from '../data/words';
import { riwayahCoveredEntries } from './riwayah-panel-data';
import type { WordMeaningEntry } from './word-meanings-data';

// FIXTURE placeholders over Hafs verse ids 10 (Hafs ayah 1) and 11 (Hafs ayah 2). One riwayah ayah covers Hafs 1-2 (a
// merge). Its word values spell Hafs 1:1 to 1:3 and 2:1 and 2:2, but not 2:3 (the last value is 0).
const HAFS_WORDS = [1, 2, 3, 1002, 1001, 0];

function pack(): PackVerse {
  return {
    surah: 2,
    ayah: 1,
    text: 'نص تجريبي 2-1',
    mark: ' ﴿نص 1﴾',
    page: 1,
    juz: 1,
    hafsFirst: 1,
    hafsLast: 2,
    hafsWords: HAFS_WORDS,
  };
}

const group: RiwayahGroup = buildRiwayahGroups([pack()])[0] as RiwayahGroup;
const verseIdToAyah = new Map<number, number>([
  [10, 1],
  [11, 2],
]);

function words(verseId: number, positions: number[], endAt?: number): WordRecord[] {
  const found: WordRecord[] = positions.map((position) => ({
    charType: 'word',
    position,
    textImlaei: `FIXTURE ${verseId}-${position}`,
    textUthmani: `FIXTURE ${verseId}-${position}`,
    verseId,
  }));
  if (endAt !== undefined) {
    found.push({ charType: 'end', position: endAt, textImlaei: 'FIXTURE end', textUthmani: 'FIXTURE end', verseId });
  }
  return found;
}

const wordsByVerse = new Map<number, WordRecord[]>([
  [10, words(10, [1, 2, 3])],
  [11, words(11, [1, 2, 3], 4)],
]);

function entry(ordinal: number, from: [number, number], to: [number, number]): WordMeaningEntry {
  return {
    firstPosition: from[1],
    firstVerseId: from[0],
    lastPosition: to[1],
    lastVerseId: to[0],
    meaning: `FIXTURE meaning ${ordinal}`,
    ordinal,
    verseId: from[0],
    word: `FIXTURE word ${ordinal}`,
  };
}

describe('riwayahCoveredEntries', () => {
  it('keeps an entry whose every Hafs word is spelled as in Hafs in the group', () => {
    const kept = riwayahCoveredEntries([entry(1, [10, 1], [10, 1])], group, verseIdToAyah, wordsByVerse);
    expect(kept.map((item) => item.ordinal)).toEqual([1]);
  });

  it('keeps an entry that runs across the two Hafs ayahs of a merge when every word of both is spelled', () => {
    const kept = riwayahCoveredEntries([entry(2, [10, 2], [11, 2])], group, verseIdToAyah, wordsByVerse);
    expect(kept.map((item) => item.ordinal)).toEqual([2]);
  });

  it('drops an entry that covers a Hafs word the riwayah spells differently', () => {
    // Hafs 2:3 is not spelled as in Hafs in this group, so the entry that reaches it is dropped.
    const kept = riwayahCoveredEntries([entry(3, [10, 1], [11, 3])], group, verseIdToAyah, wordsByVerse);
    expect(kept).toEqual([]);
  });

  it('drops an entry that reaches a verse outside the group', () => {
    const kept = riwayahCoveredEntries([entry(4, [10, 1], [12, 1])], group, verseIdToAyah, wordsByVerse);
    expect(kept).toEqual([]);
  });

  it('drops an entry that ends on Hafs 2:3, a word the group does not spell as in Hafs', () => {
    const kept = riwayahCoveredEntries([entry(5, [11, 3], [11, 4])], group, verseIdToAyah, wordsByVerse);
    expect(kept).toEqual([]);
  });

  it('drops an entry whose range is empty (the first word after the last)', () => {
    const kept = riwayahCoveredEntries([entry(6, [10, 3], [10, 2])], group, verseIdToAyah, wordsByVerse);
    expect(kept).toEqual([]);
  });

  it('keeps the entries in order and drops only those that fail', () => {
    const kept = riwayahCoveredEntries(
      [entry(1, [10, 1], [10, 1]), entry(3, [10, 1], [11, 3]), entry(7, [11, 1], [11, 2])],
      group,
      verseIdToAyah,
      wordsByVerse,
    );
    expect(kept.map((item) => item.ordinal)).toEqual([1, 7]);
  });
});
