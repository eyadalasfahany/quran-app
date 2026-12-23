import type { TajweedColorName } from '@quran/design-tokens';

import { quranGlyphRuns, quranGlyphs } from '@/shared/ui/quran-glyphs';

import { splitRecitedText } from '../recited-text';
import { splitByRuns, type TajweedRun } from './tajweed-runs';

/*
 * Pure: the spans of a coloured ayah's Skia paragraph (SkiaQuranText). The choices are the ones RecitedWords makes for
 * the plain path: the recited word takes the recited style and no tajweed colour, and the other pieces take the colour
 * of their tajweed run, or the ink. Nothing here draws. The pieces are split from the stored text; the spans are drawn
 * from the glyph map of the ayah (quranGlyphs, ADR 0142), at the same offsets, so the spans' text joined is the drawn ayah.
 */

export type ParagraphSpan = { text: string; color: string; background: string | null; separate: boolean };

/** The recited word's style: its ink, and the wash behind it when the span marking stands (null: the pill is drawn). */
export type RecitedStyle = { colour: string; background: string | null };

// The Hafs font draws lam, lam, shadda, fatha, heh as one glyph ("Allah", feature calt). A run that starts or ends inside
// that glyph would colour part of one glyph, so such a match is drawn with the feature off (`separate`).
const ALLAH = /\u0644[\u064B-\u0652]?\u0644\u0651\u064E\u0647/g;

/**
 * The drawn ayah's "Allah" matches that a tajweed run cuts. Depends only on the text and the runs, never on the recited
 * word, so a word's width does not change when it becomes the recited word.
 */
export function separateRanges(drawn: string, drawnRuns: readonly TajweedRun[]): { start: number; end: number }[] {
  const ranges: { start: number; end: number }[] = [];
  for (const match of drawn.matchAll(ALLAH)) {
    const start = match.index ?? 0;
    const end = start + match[0].length;
    const cut = drawnRuns.some(
      (run) => (run.start > start && run.start < end) || (run.end > start && run.end < end),
    );
    if (cut) {
      ranges.push({ end, start });
    }
  }
  return ranges;
}

/**
 * The spans of one ayah, in order. `recited` null means no word is marked, so every piece takes its tajweed colour or
 * the ink. Adjacent spans with the same style are joined, which never changes the text. Pieces are also cut at the edges
 * of the separate ranges, so each span is wholly separate or wholly joined.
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
    if (
      last !== undefined &&
      last.color === span.color &&
      last.background === span.background &&
      last.separate === span.separate
    ) {
      last.text += span.text;
    } else {
      spans.push({ ...span });
    }
  };

  const drawn = quranGlyphs(text);
  const drawnRuns = quranGlyphRuns(text, runs);
  const ranges = separateRanges(drawn, drawnRuns);
  const edges = ranges.flatMap((range) => [range.start, range.end]).sort((a, b) => a - b);
  const isSeparate = (index: number) => ranges.some((range) => index >= range.start && index < range.end);

  // The drawn text of [from, to), cut at the separate ranges' edges: [start, end) pairs.
  const segmentsOf = (from: number, to: number): { start: number; end: number }[] => {
    const cuts = [from, ...edges.filter((edge) => edge > from && edge < to), to];
    const segments: { start: number; end: number }[] = [];
    for (let index = 0; index < cuts.length - 1; index += 1) {
      segments.push({ end: cuts[index + 1] ?? to, start: cuts[index] ?? from });
    }
    return segments;
  };

  let offset = 0;
  for (const piece of splitRecitedText(text, activeWord)) {
    const pieceEnd = offset + piece.text.length;
    for (const segment of segmentsOf(offset, pieceEnd)) {
      const separate = isSeparate(segment.start);
      const segmentText = drawn.slice(segment.start, segment.end);
      if (recited !== null && piece.recited) {
        push({ background: recited.background, color: recited.colour, separate, text: segmentText });
      } else {
        for (const part of splitByRuns(segmentText, segment.start, drawnRuns)) {
          push({ background: null, color: part.colour === null ? ink : palette[part.colour], separate, text: part.text });
        }
      }
    }
    offset = pieceEnd;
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
