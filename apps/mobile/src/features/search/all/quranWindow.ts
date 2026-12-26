import type { WordRecord } from '@/features/reader/data/words';

/** Words shown before and after the first match of a Quran row (ADR 0159 §6, the frame). */
export const WINDOW_BEFORE = 4;
export const WINDOW_AFTER = 6;

export type WordWindow = {
  words: WordRecord[];
  highlightedPositions: number[];
  /** True when words come before the window, so it starts with «…». */
  cutBefore: boolean;
  /** True when words come after the window, so it ends with «…». */
  cutAfter: boolean;
};

/**
 * A window of whole words around the first match of an ayah: four words before it and six after, with «…» where the window
 * is cut. Only the word records are taken (the ayah-end marks are dropped); each word keeps its own position, so the
 * highlight stays on the same word. Nothing is altered.
 */
export function quranWordWindow(words: readonly WordRecord[], highlightedPositions: readonly number[]): WordWindow {
  const plain = words.filter((word) => word.charType === 'word');
  const highlighted = new Set(highlightedPositions);
  const firstMatch = plain.findIndex((word) => highlighted.has(word.position));
  const anchor = firstMatch < 0 ? 0 : firstMatch;
  const from = Math.max(0, anchor - WINDOW_BEFORE);
  const to = Math.min(plain.length, anchor + WINDOW_AFTER + 1);
  const window = plain.slice(from, to);
  return {
    words: window,
    highlightedPositions: window.filter((word) => highlighted.has(word.position)).map((word) => word.position),
    cutBefore: from > 0,
    cutAfter: to < plain.length,
  };
}
