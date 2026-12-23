// The glyph map (ADR 0142). The King Fahd Complex's Hafs font draws some marks on other codepoints than Tanzil's text
// uses, so a verse is drawn through this map. It is drawing only: the stored text, copy, share-as-text, search and
// screen readers keep Tanzil's spelling. The output has the same length as the input, and the spaces stay at the same
// indexes, so word positions and tajweed offsets still point at the same letters.
//
// NOT idempotent: the map chains (06DF→0652→06E1 across two applications). Apply it once, to the stored text.

const TANWEEN = /[\u064B\u064C\u064D]/;
// The letters after which a tanween is drawn as a sequential form (see the tanween rule below), and the sets that
// keep the plain tanween.
const SEQUENTIAL_LETTER = /[\u0621-\u063A\u0641-\u064A\u0671]/;
const TANWEEN_KEEP_LETTERS = new Set([0x0621, 0x0623, 0x0625, 0x0624, 0x0626, 0x0647, 0x0639, 0x062d, 0x063a, 0x062e, 0x0671]);
const SINGLE_VOWEL: Record<string, string> = { '\u064B': '\u064E', '\u064C': '\u064F', '\u064D': '\u0650' };
const SEQUENTIAL: Record<string, string> = { '\u064B': '\u0657', '\u064C': '\u065E', '\u064D': '\u0656' };
const FINAL_MARKS = new Set(['\u06E2', '\u06ED']);
// Lam, optional marks on the lam, tatweel, hamza above, fatha, alef: the lam-alef written with a hamza.
const LAM_HAMZA_ALEF = /(\u0644[\u064B-\u0652]{0,2})\u0640\u0654\u064E\u0627/g;
// A superscript alef, a hamza above and a sukun (2:72): the hamza becomes a plain hamza, the sukun the font's sukun.
const HAMZA_BEFORE_SUKUN = /\u0670\u0654\u0652/g;
// Single-character remaps applied to what no earlier rule took.
const REMAP: Record<string, string> = {
  '\u0652': '\u06E1',
  '\u06DF': '\u0652',
  '\u06EB': '\u06EC',
  '\u06E3': '\u06DC',
};

// The sequential or single-vowel form of the tanween at `index`, or null when it keeps its own form (no change).
function tanweenAt(text: string, index: number): string | null {
  const mark = text[index] ?? '';
  let next = index + 1;
  if (text[next] === '\u0651') {
    next += 1;
  }
  if (FINAL_MARKS.has(text[next] ?? '')) {
    return SINGLE_VOWEL[mark] ?? null;
  }
  const space = text.indexOf(' ', index + 1);
  if (space === -1) {
    return null;
  }
  let letterAt = -1;
  for (let i = space + 1; i < text.length; i += 1) {
    if (SEQUENTIAL_LETTER.test(text[i] ?? '')) {
      letterAt = i;
      break;
    }
  }
  if (letterAt === -1) {
    return null;
  }
  const letter = text.charCodeAt(letterAt);
  if (TANWEEN_KEEP_LETTERS.has(letter)) {
    return null;
  }
  return SEQUENTIAL[mark] ?? null;
}

/**
 * The text as the font draws it. Same length, spaces at the same indexes. Rules, applied to the original positions in
 * this order, each position taken by at most one rule:
 *  a. a tanween becomes a single vowel before a final mark (06E2, 06ED), or a sequential form before most letters;
 *     before a letter from the keep list, or at the end of the text, it stays as it is;
 *  b. the lam with a hamza-alef (tatweel, hamza above, fatha, alef) becomes lam, alef with hamza, madda, and two
 *     zero-width non-joiners (the visible glyph sits on the madda, so the alef's run moves there: quranGlyphRuns);
 *  c. the superscript alef with hamza above and sukun becomes the superscript alef, a plain hamza and the font's sukun
 *     (06E1, not 0652: 0652 is the font's circle over a silent letter);
 *  d. the remaining sukun, circle and ishmam/small seen marks are remapped.
 */
export function quranGlyphs(text: string): string {
  const out = text.split('');
  const assigned = new Array<boolean>(text.length).fill(false);

  for (let i = 0; i < text.length; i += 1) {
    if (!TANWEEN.test(text[i] ?? '')) {
      continue;
    }
    const form = tanweenAt(text, i);
    assigned[i] = true;
    if (form !== null) {
      out[i] = form;
    }
  }

  for (const match of text.matchAll(LAM_HAMZA_ALEF)) {
    const start = match.index;
    const end = start + match[0].length;
    const positions = [end - 4, end - 3, end - 2, end - 1];
    if (positions.some((position) => assigned[position])) {
      continue;
    }
    out[positions[0] ?? 0] = '\u0623';
    out[positions[1] ?? 0] = '\u0653';
    out[positions[2] ?? 0] = '\u200C';
    out[positions[3] ?? 0] = '\u200C';
    for (const position of positions) {
      assigned[position] = true;
    }
  }

  for (const match of text.matchAll(HAMZA_BEFORE_SUKUN)) {
    const start = match.index;
    if (assigned[start] || assigned[start + 1] || assigned[start + 2]) {
      continue;
    }
    out[start + 1] = '\u0621';
    out[start + 2] = '\u06E1';
    assigned[start] = true;
    assigned[start + 1] = true;
    assigned[start + 2] = true;
  }

  for (let i = 0; i < text.length; i += 1) {
    const remap = REMAP[text[i] ?? ''];
    if (!assigned[i] && remap !== undefined) {
      out[i] = remap;
    }
  }

  return out.join('');
}

/**
 * The drawn text of several words: joined with single spaces, mapped once, and cut back to each word's length. Tanween
 * and the lam-alef look at the next word, so the context across words is kept.
 */
export function quranGlyphWords(words: readonly string[]): string[] {
  const drawn = quranGlyphs(words.join(' '));
  const result: string[] = [];
  let offset = 0;
  for (const word of words) {
    result.push(drawn.slice(offset, offset + word.length));
    offset += word.length + 1;
  }
  return result;
}

/**
 * Tajweed runs moved to the drawn glyphs. A lam-alef's visible glyph sits on the madda (the second of its four
 * characters), so a run that starts on the alef starts there instead, as long as it does not overlap the run before it.
 * The count and every other run are unchanged.
 */
export function quranGlyphRuns<T extends { start: number; end: number }>(text: string, runs: readonly T[]): T[] {
  const moved = new Map<number, number>();
  for (const match of text.matchAll(LAM_HAMZA_ALEF)) {
    const alef = match.index + match[0].length - 1;
    moved.set(alef, alef - 2);
  }
  const result: T[] = [];
  for (const run of runs) {
    const target = moved.get(run.start);
    const previousEnd = result.at(-1)?.end ?? 0;
    if (target !== undefined && target >= previousEnd) {
      result.push({ ...run, start: target });
    } else {
      result.push(run);
    }
  }
  return result;
}
