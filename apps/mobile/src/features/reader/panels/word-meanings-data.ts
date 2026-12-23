import type { SqlExecutor } from '@/core/db/sql-executor';
import type { WordRecord } from '../data/words';

// ADR 0123: the word meanings of one ayah. An entry is listed in the ayah its quoted word starts in (verse_id). A
// two-ayah entry also shows in the ayah it ends in, so the highlight there covers its last words.
export type WordMeaningEntry = {
  word: string;
  meaning: string;
  verseId: number;
  ordinal: number;
  firstVerseId: number;
  firstPosition: number;
  lastVerseId: number;
  lastPosition: number;
};

/** What a word-meaning entry covers: the word positions from its first ayah to its last. */
export type WordMeaningSpan = Pick<WordMeaningEntry, 'firstVerseId' | 'firstPosition' | 'lastVerseId' | 'lastPosition'>;

export type WordMeaningsForVerse = {
  /** The word meanings pack is installed on this device (a missing pack shows a loading state, not "no entries"). */
  installed: boolean;
  /** The entries listed under this ayah, in ordinal order. */
  entries: WordMeaningEntry[];
  /** Every entry that touches this ayah, the listed ones and those that end here, for the highlight. */
  spans: WordMeaningEntry[];
};

type EntryRow = Omit<WordMeaningEntry, 'ordinal'> & { ordinal: number };

const NO_RESOURCE = null;

export function activeWordMeaningsResourceId(db: SqlExecutor): number | null {
  const row = db.get<{ resourceId: number }>(
    `SELECT resource_id AS resourceId FROM installed_resources
     WHERE "group" = 'word_meanings'
     ORDER BY resource_id ASC
     LIMIT 1`,
  );
  return row?.resourceId ?? NO_RESOURCE;
}

export function loadWordMeanings(db: SqlExecutor, verseId: number): WordMeaningsForVerse {
  const resourceId = activeWordMeaningsResourceId(db);
  if (resourceId === null) {
    return { installed: false, entries: [], spans: [] };
  }
  const rows = db.all<EntryRow>(
    `SELECT
       word,
       meaning,
       verse_id AS verseId,
       ordinal,
       first_verse_id AS firstVerseId,
       first_position AS firstPosition,
       last_verse_id AS lastVerseId,
       last_position AS lastPosition
     FROM word_meanings
     WHERE resource_id = ? AND (verse_id = ? OR last_verse_id = ?)
     ORDER BY id`,
    [resourceId, verseId, verseId],
  );
  const spans = rows;
  const entries = rows.filter((row) => row.verseId === verseId).sort((a, b) => a.ordinal - b.ordinal);
  return { installed: true, entries, spans };
}

/**
 * The word positions of this ayah (the words' `position`) that any entry covers. An entry that starts in an earlier
 * ayah covers this ayah from its first word; one that ends in a later ayah covers this ayah up to its last word.
 * Positions outside 1..wordCount are never returned.
 */
export function highlightedPositions(entries: readonly WordMeaningSpan[], verseId: number, wordCount: number): Set<number> {
  const positions = new Set<number>();
  for (const entry of entries) {
    if (entry.firstVerseId > verseId || entry.lastVerseId < verseId) {
      continue;
    }
    const from = entry.firstVerseId === verseId ? entry.firstPosition : 1;
    const to = entry.lastVerseId === verseId ? entry.lastPosition : wordCount;
    for (let position = Math.max(1, from); position <= Math.min(wordCount, to); position++) {
      positions.add(position);
    }
  }
  return positions;
}

/** An entry's Quran words, from the app's own Quran text, for display (ADR 0123 amendment, 18 Dec 2026). */
export type EntryQuranWords = { uthmani: string; imlaei: string };

/**
 * The words an entry explains, taken from the app's `words` at the entry's range and joined by single spaces.
 * The book quotes each word in the King Fahd Complex's encoding, made for the Complex's own font; drawn in the app's
 * Quran font some of its marks break apart. The range points at the same words, so the app shows them in its own Quran
 * text, the same characters as the ayah above. Returns null when a word of the range is missing.
 */
export function entryQuranWords(
  entry: WordMeaningSpan,
  wordsByVerse: ReadonlyMap<number, readonly WordRecord[]>,
): EntryQuranWords | null {
  const picked: WordRecord[] = [];
  for (let verseId = entry.firstVerseId; verseId <= entry.lastVerseId; verseId++) {
    const words = (wordsByVerse.get(verseId) ?? []).filter((word) => word.charType === 'word');
    if (words.length === 0) {
      return null;
    }
    const from = verseId === entry.firstVerseId ? entry.firstPosition : 1;
    const to = verseId === entry.lastVerseId ? entry.lastPosition : (words.at(-1)?.position ?? 0);
    for (let position = from; position <= to; position++) {
      const word = words.find((candidate) => candidate.position === position);
      if (word === undefined) {
        return null;
      }
      picked.push(word);
    }
  }
  if (picked.length === 0) {
    return null;
  }
  return {
    uthmani: picked.map((word) => word.textUthmani).join(' '),
    imlaei: picked.map((word) => word.textImlaei).join(' '),
  };
}
