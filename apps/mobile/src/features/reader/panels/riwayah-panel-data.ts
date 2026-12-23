import type { SqlExecutor } from '@/core/db/sql-executor';
import { hafsWordRefs, type RiwayahGroup } from '@/core/riwayah-text';

import type { WordRecord } from '../data/words';
import type { VerseRecord } from '../data/verses';
import { type AyahPanelData, loadAyahPanelData, loadTafsirPassage } from './panel-data';
import { loadWordMeanings, type WordMeaningEntry, type WordMeaningsForVerse } from './word-meanings-data';

/**
 * The panel data of every Hafs ayah a riwayah group covers, in order (ADR 0100). A group of one Hafs ayah gives one
 * entry, so the Hafs path is unchanged. Hafs ayahs that the database does not hold are skipped.
 */
export function loadGroupPanelData(db: SqlExecutor, surah: number, hafsNumbers: readonly number[]): AyahPanelData[] {
  const rows: AyahPanelData[] = [];
  for (const hafsAyah of hafsNumbers) {
    const row = loadAyahPanelData(db, `${surah}:${hafsAyah}`);
    if (row !== null) {
      rows.push(row);
    }
  }
  return rows;
}

type GroupPassage = { coverage: { from: number; to: number } | null; html: string };

/**
 * The tafsir of every verse of a group, one after the other (ADR 0100). One verse gives the Hafs passage unchanged; a
 * passage that several of the verses share is written once. Null when no verse has a passage.
 */
export function loadGroupTafsirPassage(
  db: SqlExecutor,
  resourceId: number,
  verses: readonly VerseRecord[],
): GroupPassage | null {
  const [only] = verses;
  if (only === undefined) {
    return null;
  }
  if (verses.length === 1) {
    return loadTafsirPassage(db, resourceId, only);
  }
  const htmls: string[] = [];
  for (const verse of verses) {
    const passage = loadTafsirPassage(db, resourceId, verse);
    if (passage !== null && !htmls.includes(passage.html)) {
      htmls.push(passage.html);
    }
  }
  if (htmls.length === 0) {
    return null;
  }
  const last = verses[verses.length - 1] ?? only;
  return { coverage: { from: only.verseNumber, to: last.verseNumber }, html: htmls.join('') };
}

/** The word meanings listed under any of the given Hafs verses, merged and without repeats (ADR 0123). */
export function loadGroupWordMeanings(db: SqlExecutor, verseIds: readonly number[]): WordMeaningsForVerse {
  let installed = false;
  const entries = new Map<string, WordMeaningEntry>();
  const spans = new Map<string, WordMeaningEntry>();
  for (const verseId of verseIds) {
    const found = loadWordMeanings(db, verseId);
    installed = installed || found.installed;
    for (const entry of found.entries) {
      entries.set(`${entry.verseId}:${entry.ordinal}`, entry);
    }
    for (const span of found.spans) {
      spans.set(`${span.verseId}:${span.ordinal}`, span);
    }
  }
  return {
    entries: [...entries.values()].sort((a, b) => a.verseId - b.verseId || a.ordinal - b.ordinal),
    installed,
    spans: [...spans.values()],
  };
}

/**
 * The entries a riwayah group lists (ADR 0100): an entry is kept only when every Hafs word it covers is written as in
 * Hafs in this group. `verseIdToAyah` maps each Hafs verse id of the group to its Hafs ayah number; `wordsByVerse` holds
 * those verses' words. An entry that reaches a verse outside the group is dropped.
 */
export function riwayahCoveredEntries<T extends Pick<WordMeaningEntry, 'firstVerseId' | 'firstPosition' | 'lastVerseId' | 'lastPosition'>>(
  entries: readonly T[],
  group: RiwayahGroup,
  verseIdToAyah: ReadonlyMap<number, number>,
  wordsByVerse: ReadonlyMap<number, readonly WordRecord[]>,
): T[] {
  const spelledAsHafs = new Set<string>();
  for (const ayah of group.ayahs) {
    for (const ref of hafsWordRefs(ayah)) {
      spelledAsHafs.add(`${ref.hafsAyah}:${ref.position}`);
    }
  }
  return entries.filter((entry) => entryCovered(entry, spelledAsHafs, verseIdToAyah, wordsByVerse));
}

function entryCovered(
  entry: Pick<WordMeaningEntry, 'firstVerseId' | 'firstPosition' | 'lastVerseId' | 'lastPosition'>,
  spelledAsHafs: ReadonlySet<string>,
  verseIdToAyah: ReadonlyMap<number, number>,
  wordsByVerse: ReadonlyMap<number, readonly WordRecord[]>,
): boolean {
  for (let verseId = entry.firstVerseId; verseId <= entry.lastVerseId; verseId += 1) {
    const hafsAyah = verseIdToAyah.get(verseId);
    const words = (wordsByVerse.get(verseId) ?? []).filter((word) => word.charType === 'word');
    const lastWord = words.at(-1);
    if (hafsAyah === undefined || lastWord === undefined) {
      return false;
    }
    const from = verseId === entry.firstVerseId ? entry.firstPosition : 1;
    const to = verseId === entry.lastVerseId ? entry.lastPosition : lastWord.position;
    if (from > to) {
      return false;
    }
    for (let position = from; position <= to; position += 1) {
      if (!spelledAsHafs.has(`${hafsAyah}:${position}`)) {
        return false;
      }
    }
  }
  return true;
}
