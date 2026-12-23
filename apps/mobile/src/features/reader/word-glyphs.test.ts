import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

import { themes } from '@/core/theme';
import { quranGlyphs } from '@/shared/ui/quran-glyphs';

import { isWordToken, splitRecitedText } from './recited-text';
import { paragraphSpans, recitedRange } from './tajweed/tajweed-paragraph';

// Word by word (ADR 0142): the recited word's range in the stored text is the same as before the glyph map, and the
// drawn slice at that range is the glyph map of the stored text there.
const seedPath = join(process.cwd(), 'assets/db/tanzil-seed.db');
const palette = themes.light.tajweed;
const ink = themes.light.colors.ink;
const recited = { background: 'recited-wash', colour: 'recited-ink' };

// The word ranges by splitting the stored text on its spaces, with no glyph map in between.
function storedWordRanges(text: string): { start: number; end: number }[] {
  const ranges: { start: number; end: number }[] = [];
  let offset = 0;
  for (const token of text.split(' ')) {
    if (token.length > 0 && isWordToken(token)) {
      ranges.push({ end: offset + token.length, start: offset });
    }
    offset += token.length + 1;
  }
  return ranges;
}

describe('word by word on the drawn verses', () => {
  const db = new DatabaseSync(seedPath, { readOnly: true });
  const verses = db.prepare('SELECT text_uthmani FROM verses ORDER BY id').all() as { text_uthmani: string }[];
  afterAll(() => db.close());

  it('gives every recited word the range of the stored word, and the drawn slice of that range', () => {
    let words = 0;
    for (const { text_uthmani: text } of verses) {
      const drawn = quranGlyphs(text);
      storedWordRanges(text).forEach((expected, index) => {
        const range = recitedRange(text, index + 1);
        expect(range).toEqual(expected);
        const slice = drawn.slice(expected.start, expected.end);
        expect(slice).toBe(quranGlyphs(text).slice(range!.start, range!.end));
        expect(slice.length).toBe(text.slice(expected.start, expected.end).length);
        words += 1;
      });
    }
    expect(words).toBeGreaterThan(70000);
  });

  it('joins the drawn spans of every verse to the drawn ayah, whichever word is recited', () => {
    for (const { text_uthmani: text } of verses.slice(0, 400)) {
      const count = storedWordRanges(text).length;
      for (const activeWord of [0, 1, count]) {
        const spans = paragraphSpans(text, activeWord, [], recited, palette, ink);
        expect(spans.map((span) => span.text).join('')).toBe(quranGlyphs(text));
      }
    }
  });

  it('marks the same word, by its stored text, in the drawn pieces', () => {
    for (const { text_uthmani: text } of verses.slice(0, 400)) {
      const drawn = quranGlyphs(text);
      const pieces = splitRecitedText(text, 1);
      const marked = pieces.find((piece) => piece.recited);
      if (marked === undefined) {
        continue;
      }
      const range = recitedRange(text, 1)!;
      expect(text.slice(range.start, range.end)).toBe(marked.text);
      expect(drawn.slice(range.start, range.end)).toBe(quranGlyphs(text).slice(range.start, range.end));
    }
  });
});
