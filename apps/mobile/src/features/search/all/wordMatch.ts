import { wordForms } from '../wordForms';

import type { NormalizedText } from './normalizedText';

// Letters and digits make a word; a bracket or a quote mark before one is not part of it.
const WORD_CHAR = /[\p{L}\p{N}]/u;

/** A word of a normalised text, as units of `norm`. */
export type WordRange = { start: number; end: number };

/**
 * The first word of a normalised text that starts with any word form of the token (ADR 0159 §3), or null. The token's core
 * (without «ال») is found first, cheaply; the word around each hit is then checked against the forms.
 */
export function findWord(text: NormalizedText, token: string): WordRange | null {
  const core = token.startsWith('ال') && token.length > 2 ? token.slice(2) : token;
  if (core.length === 0) {
    return null;
  }
  const forms = wordForms(token);
  const { norm } = text;
  let at = norm.indexOf(core);
  while (at >= 0) {
    let start = at;
    while (start > 0 && WORD_CHAR.test(norm.charAt(start - 1))) {
      start -= 1;
    }
    let end = at + core.length;
    while (end < norm.length && WORD_CHAR.test(norm.charAt(end))) {
      end += 1;
    }
    const word = norm.slice(start, end);
    if (forms.some((form) => word.startsWith(form))) {
      return { start, end };
    }
    at = norm.indexOf(core, at + 1);
  }
  return null;
}

/** Each token's first word in the text (null where a token has none). */
export function findWords(text: NormalizedText, tokens: readonly string[]): (WordRange | null)[] {
  return tokens.map((token) => findWord(text, token));
}

/** Whether every token has a word in the text. */
export function containsEveryWord(text: NormalizedText, tokens: readonly string[]): boolean {
  return tokens.every((token) => findWord(text, token) !== null);
}

/**
 * The match a snippet is cut around: the longest query word that was found, the first of them on a tie. A question like
 * «ما حكم العمرة» is shown at «العمرة», not at the first «ما». Null when nothing was found.
 */
export function mainMatch(ranges: readonly (WordRange | null)[], tokens: readonly string[]): WordRange | null {
  let best: WordRange | null = null;
  let length = 0;
  ranges.forEach((range, position) => {
    const size = tokens[position]?.length ?? 0;
    if (range !== null && size > length) {
      best = range;
      length = size;
    }
  });
  return best;
}

/** The range of the original text for a range of the normalised one (a word, marks included). */
export function originalRange(text: NormalizedText, range: WordRange): { start: number; end: number } {
  return { start: text.starts[range.start] ?? 0, end: text.ends[range.end - 1] ?? 0 };
}
