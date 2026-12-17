import type { TajweedColorName } from '@quran/design-tokens';

import { splitRecitedText } from '../recited-text';
import { splitByRuns, type TajweedRun } from './tajweed-runs';

/*
 * Pure: the spans of a coloured ayah's Skia paragraph (SkiaQuranText). The choices are the ones RecitedWords makes for
 * the plain path: the recited word takes the recited style and no tajweed colour, and the other pieces take the colour of
 * their tajweed run, or the ink. Nothing here draws; the spans' text joined is the ayah's text exactly.
 */

export type ParagraphSpan = { text: string; color: string; background: string | null };

/** The recited word's style: its ink, and the wash behind it when the span marking stands (null: the pill is drawn). */
export type RecitedStyle = { colour: string; background: string | null };

/**
 * The spans of one ayah, in order. `recited` null means no word is marked, so every piece takes its tajweed colour or
 * the ink. Adjacent spans with the same style are joined, which never changes the text.
 */
export function paragraphSpans(
  text: string,
  activeWord: number,
  runs: readonly TajweedRun[],
  recited: RecitedStyle | null,
  palette: Record<TajweedColorName, string>,
  ink: string,
): ParagraphSpan[] {
  const spans: ParagraphSpan[] = [];
  const push = (span: ParagraphSpan) => {
    const last = spans.at(-1);
    if (last !== undefined && last.color === span.color && last.background === span.background) {
      last.text += span.text;
    } else {
      spans.push({ ...span });
    }
  };

  let offset = 0;
  for (const piece of splitRecitedText(text, activeWord)) {
    if (recited !== null && piece.recited) {
      push({ background: recited.background, color: recited.colour, text: piece.text });
    } else {
      for (const part of splitByRuns(piece.text, offset, runs)) {
        push({ background: null, color: part.colour === null ? ink : palette[part.colour], text: part.text });
      }
    }
    offset += piece.text.length;
  }
  return spans;
}

/** The UTF-16 range of the recited word in the ayah's text, or null when no word matches. */
export function recitedRange(text: string, activeWord: number): { start: number; end: number } | null {
  let offset = 0;
  for (const piece of splitRecitedText(text, activeWord)) {
    if (piece.recited) {
      return { end: offset + piece.text.length, start: offset };
    }
    offset += piece.text.length;
  }
  return null;
}
