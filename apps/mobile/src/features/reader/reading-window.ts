import type { SqlExecutor } from '@/core/db/sql-executor';

import { getChapter } from './data/chapters';
import { getVerseByKey, getVerseRange, verseKeyToId, type VerseRecord } from './data/verses';
import { groupOf, type RiwayahGroup } from '@/core/riwayah-text';
import { riwayahRowText } from './riwayah-drawing';

import type { ReadingRow, RiwayahRowInfo } from './reading-list-types';

export const READING_WINDOW_HALF = 100;
export const READING_WINDOW_EXTEND = 50;
export const LAST_VERSE_ID = 6236;

export function verseWindowBounds(centerId: number, half = READING_WINDOW_HALF): { fromId: number; toId: number } {
  return {
    fromId: Math.max(1, centerId - half),
    toId: Math.min(LAST_VERSE_ID, centerId + half),
  };
}

export function expandWindowEnd(toId: number, extend = READING_WINDOW_EXTEND): number {
  return Math.min(LAST_VERSE_ID, toId + extend);
}

export function expandWindowStart(fromId: number, extend = READING_WINDOW_EXTEND): number {
  return Math.max(1, fromId - extend);
}

export function shouldShowBismillahRow(chapterId: number, verseNumber: number, bismillahPre: number): boolean {
  return verseNumber === 1 && bismillahPre === 1;
}

/**
 * A riwayah's text as the rows read it (ADR 0100): its face and its smallest groups of each surah. Absent for Hafs.
 */
export type RiwayahRowSource = {
  face: string;
  /** The riwayah's own ayah count of one surah (Focus progress, surah header), or null when it cannot be read. */
  surahAyahCount: (surah: number) => number | null;
  /** The surah's groups, or null when they cannot be read: that surah then draws Hafs (ADR 0100). */
  groups: (surah: number) => RiwayahGroup[] | null;
};

/**
 * The reading rows of a window. With a riwayah source, one row per riwayah group, keyed by the group's first Hafs verse;
 * a Hafs verse with no group (the unnumbered basmala of Fatiha in Warsh and Qalun) gets no ayah row of its own.
 * Without a source the rows are the Hafs rows, as before.
 */
export function buildReadingRows(db: SqlExecutor, fromId: number, toId: number, riwayah?: RiwayahRowSource): ReadingRow[] {
  const verses = getVerseRange(db, fromId, toId);
  if (verses.length === 0) {
    return [];
  }

  const rows: ReadingRow[] = [];
  const emittedGroups = new Set<string>();
  const groupsBySurah = new Map<number, RiwayahGroup[]>();

  for (const verse of verses) {
    if (verse.verseNumber === 1) {
      const chapter = getChapter(db, verse.chapterId);
      if (chapter !== undefined) {
        rows.push({ type: 'surah-header', key: `surah-${chapter.id}`, chapter });
        if (shouldShowBismillahRow(chapter.id, verse.verseNumber, chapter.bismillahPre) && chapter.bismillahText !== null) {
          rows.push({ type: 'bismillah', key: `bismillah-${chapter.id}`, text: chapter.bismillahText });
        }
      }
    }

    if (riwayah === undefined) {
      rows.push({ type: 'ayah', key: verse.verseKey, verse });
      continue;
    }

    let groups = groupsBySurah.get(verse.chapterId);
    if (groups === undefined) {
      groups = riwayah.groups(verse.chapterId) ?? [];
      groupsBySurah.set(verse.chapterId, groups);
    }
    const group = groupOf(groups, verse.verseNumber);
    if (group === undefined) {
      // The unnumbered basmala of Fatiha has no riwayah ayah: a bismillah row, without a number, stands for it.
      if (verse.chapterId === 1 && verse.verseNumber === 1) {
        // Fatiha's chapter has no separate bismillah text: its verse 1:1 is the basmala itself, drawn as stored in Hafs.
        rows.push({ type: 'bismillah', key: 'bismillah-1-riwayah', text: verse.textUthmani });
        continue;
      }
      rows.push({ type: 'ayah', key: verse.verseKey, verse });
      continue;
    }
    const groupKey = `${verse.chapterId}:${group.hafsFirst}`;
    if (emittedGroups.has(groupKey)) {
      continue;
    }
    emittedGroups.add(groupKey);
    // The row is keyed by the group's first Hafs verse, which may sit before the window: it is read by its own key.
    const first = group.hafsFirst === verse.verseNumber ? verse : getVerseByKey(db, `${verse.chapterId}:${group.hafsFirst}`);
    if (first === undefined) {
      continue;
    }
    rows.push({ type: 'ayah', key: first.verseKey, verse: first, riwayah: riwayahRowInfo(first, group, riwayah.face) });
  }

  return rows;
}

function riwayahRowInfo(verse: VerseRecord, group: RiwayahGroup, face: string): RiwayahRowInfo {
  return {
    face,
    text: riwayahRowText(group),
    numbers: group.ayahs.map((ayah) => ayah.number),
    chapterId: verse.chapterId,
    hafsFirst: group.hafsFirst,
    hafsLast: group.hafsLast,
  };
}

/** Whether a reading row shows this Hafs verse: its own verse, or any verse of its riwayah group. */
export function rowHoldsVerse(row: ReadingRow, verseKey: string): boolean {
  if (row.type !== 'ayah') {
    return false;
  }
  if (row.riwayah === undefined) {
    return row.verse.verseKey === verseKey;
  }
  const [chapter, verse] = verseKey.split(':').map(Number);
  return chapter === row.riwayah.chapterId && verse !== undefined && verse >= row.riwayah.hafsFirst && verse <= row.riwayah.hafsLast;
}

export function resolveCenterId(db: SqlExecutor, verseKey: string): number {
  return verseKeyToId(db, verseKey) ?? 1;
}

export function firstAyahVerseKeyInRows(rows: readonly ReadingRow[]): string | undefined {
  for (const row of rows) {
    if (row.type === 'ayah') {
      return row.verse.verseKey;
    }
  }
  return undefined;
}

export function verseKeyFromRow(row: ReadingRow): string | undefined {
  return row.type === 'ayah' ? row.verse.verseKey : undefined;
}

export function anchorVerseInSeed(db: SqlExecutor, verseKey: string): VerseRecord | undefined {
  return getVerseByKey(db, verseKey);
}

/**
 * The row the list opens at for a verse. Opening a surah at its first ayah shows its title and
 * bismillah too, so it opens at the surah header; any other ayah opens at its own row.
 */
export function anchorRowIndex(rows: readonly ReadingRow[], verseKey: string): number {
  const [chapter, verse] = verseKey.split(':').map(Number);
  if (verse === 1) {
    const header = rows.findIndex((row) => row.type === 'surah-header' && row.chapter.id === chapter);
    if (header >= 0) {
      return header;
    }
  }
  return rows.findIndex((row) => rowHoldsVerse(row, verseKey));
}
