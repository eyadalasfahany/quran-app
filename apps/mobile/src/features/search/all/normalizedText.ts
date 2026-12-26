/**
 * A text in its search form, with the position of each of its characters in the original (ADR 0159 §3). `norm` is what
 * `normalizeForSearch` gives, lower-cased for Latin; `starts` and `ends` map each of its UTF-16 units back to the
 * original, so a match can be shown on the text as it was written. The original is never changed.
 */
export type NormalizedText = {
  norm: string;
  /** For each unit of `norm`, where its original character starts. */
  starts: Int32Array;
  /** For each unit of `norm`, where its original character ends (marks that follow it are included). */
  ends: Int32Array;
};

const STRIPPED = /[\u0640\u064B-\u065F\u0670\u06D6-\u06ED]/u;
const WHITESPACE = /\s/u;
const LETTER_MAP: Readonly<Record<string, string>> = {
  '\u0622': '\u0627',
  '\u0623': '\u0627',
  '\u0625': '\u0627',
  '\u0629': '\u0647',
  '\u0649': '\u064A',
  '\u0671': '\u0627',
};

/**
 * Normalises a text the way `normalizeForSearch` does (marks stripped, alef and ta-marbuta forms mapped, whitespace
 * collapsed and trimmed), lower-cases Latin, and records where each unit came from. A test checks it against
 * `normalizeForSearch` on the same text.
 */
export function normalizeWithMap(original: string): NormalizedText {
  const starts = new Int32Array(original.length);
  const ends = new Int32Array(original.length);
  let norm = '';
  let units = 0;
  let offset = 0;
  let spaceStart = -1;
  let spaceEnd = -1;

  for (const char of original) {
    const start = offset;
    const end = offset + char.length;
    offset = end;

    if (STRIPPED.test(char)) {
      // A mark belongs to the letter before it, so a highlight covers it.
      if (units > 0) {
        ends[units - 1] = end;
      }
      continue;
    }

    if (WHITESPACE.test(char)) {
      if (units > 0 && spaceStart < 0) {
        spaceStart = start;
      }
      if (spaceStart >= 0) {
        spaceEnd = end;
      }
      continue;
    }

    if (spaceStart >= 0) {
      norm += ' ';
      starts[units] = spaceStart;
      ends[units] = spaceEnd;
      units += 1;
      spaceStart = -1;
    }

    const mapped = LETTER_MAP[char] ?? char;
    const lower = mapped.toLowerCase();
    const out = lower.length === mapped.length ? lower : mapped;
    norm += out;
    for (let k = 0; k < out.length; k += 1) {
      starts[units] = start;
      ends[units] = end;
      units += 1;
    }
  }

  return { norm, starts: starts.slice(0, units), ends: ends.slice(0, units) };
}

/** The normalised words of a query, in the form `normalizeWithMap` gives them. */
export function queryWords(raw: string): string[] {
  // Punctuation is not part of a word: «عرفات؟» searches for «عرفات».
  return normalizeWithMap(raw).norm.match(/[\p{L}\p{N}]+/gu) ?? [];
}
