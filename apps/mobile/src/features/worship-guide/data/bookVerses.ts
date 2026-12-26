import { getQuranSegmentTextsBatch } from '@/features/azkar/data/content-repository';
import type { SqlExecutor } from '@/core/db/sql-executor';

import type { BookBlock, BookRun, BookVersePlace } from './bookModel';

/** A verse's place as one string, the key the resolved map uses. */
export function bookVerseKey(place: BookVersePlace): string {
  const [surah, from, to, wordFrom, wordTo] = place;
  return `${surah}:${from}:${to}:${wordFrom ?? ''}:${wordTo ?? ''}`;
}

/**
 * The Arabic text of every verse a booklet quotes, read from the app's own mushaf text (ADR 0158). Each place maps to
 * its verses joined with one space, untrimmed and unchanged. A place that does not resolve has no entry, so it draws
 * nothing. One batch query per call; the caller keeps the result (`useMemo`), not each render.
 */
export function resolveBookVerses(
  db: SqlExecutor,
  blocks: readonly BookBlock[],
  notes: readonly (readonly BookRun[])[],
): ReadonlyMap<string, string> {
  const places = new Map<string, BookVersePlace>();
  const collect = (runs: readonly BookRun[]) => {
    for (const run of runs) {
      if (typeof run !== 'string') {
        places.set(bookVerseKey(run.q), run.q);
      }
    }
  };
  for (const block of blocks) {
    collect(block.t);
  }
  for (const note of notes) {
    collect(note);
  }
  if (places.size === 0) {
    return new Map();
  }

  const keys = [...places.keys()];
  const segments = keys.map((key) => {
    const [surah, from, to, wordFrom, wordTo] = places.get(key) as BookVersePlace;
    return {
      kind: 'quran' as const,
      quranSurah: surah,
      quranVerseFrom: from,
      quranVerseTo: to,
      wordFrom,
      wordTo,
    };
  });
  const texts = getQuranSegmentTextsBatch(db, segments);

  const resolved = new Map<string, string>();
  keys.forEach((key, index) => {
    const verses = texts[index] ?? [];
    if (verses.length > 0) {
      resolved.set(key, verses.join(' '));
    }
  });
  return resolved;
}
