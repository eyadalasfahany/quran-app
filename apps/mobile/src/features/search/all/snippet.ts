import type { MatchRange } from '@/features/azkar/data';

/** The words shown on each side of a match in a guide or booklet hit (ADR 0159 §3). */
export const SNIPPET_WORDS = 8;

export type WordSnippet = { text: string; highlight: MatchRange | null };

const SPACE = /\s/u;

/** The index where `words` words start before `index`, counted in whitespace-separated words. */
function startBefore(text: string, index: number, words: number): number {
  let at = index;
  for (let seen = 0; seen < words && at > 0; seen += 1) {
    while (at > 0 && SPACE.test(text.charAt(at - 1))) {
      at -= 1;
    }
    while (at > 0 && !SPACE.test(text.charAt(at - 1))) {
      at -= 1;
    }
  }
  return at;
}

/** The index after `words` words from `index`. */
function endAfter(text: string, index: number, words: number): number {
  let at = index;
  for (let seen = 0; seen < words && at < text.length; seen += 1) {
    while (at < text.length && SPACE.test(text.charAt(at))) {
      at += 1;
    }
    while (at < text.length && !SPACE.test(text.charAt(at))) {
      at += 1;
    }
  }
  return at;
}

/**
 * A window of `text` about `SNIPPET_WORDS` words either side of the match, with «…» where it is cut. The text inside is the
 * original, never altered; the highlight moves with the window. A text with no match comes back cut at its start.
 */
export function wordSnippet(text: string, match: MatchRange | null, words = SNIPPET_WORDS): WordSnippet {
  const start = match === null ? 0 : startBefore(text, match.start, words);
  const end = match === null ? endAfter(text, 0, words * 2) : endAfter(text, match.end, words);
  const prefix = start > 0 ? '…' : '';
  const suffix = end < text.length ? '…' : '';
  const body = text.slice(start, end);
  return {
    text: `${prefix}${body}${suffix}`,
    highlight: match === null ? null : { start: match.start - start + prefix.length, end: match.end - start + prefix.length },
  };
}
