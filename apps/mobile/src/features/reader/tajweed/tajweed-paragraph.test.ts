import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

import { themes } from '@/core/theme';
import { quranGlyphRuns, quranGlyphs } from '@/shared/ui/quran-glyphs';

import { paragraphSpans, recitedRange, separateRanges } from './tajweed-paragraph';
import { parseTajweedRuns } from './tajweed-runs';

const palette = themes.light.tajweed;
const ink = themes.light.colors.ink;
const TEXT = 'alpha beta gamma delta';
const recited = { background: 'recited-wash', colour: 'recited-ink' };

describe('paragraphSpans', () => {
  it('rejoins to the exact text, spaces and marks included', () => {
    const text = 'alpha - beta  gamma';
    const spans = paragraphSpans(text, 2, [{ colour: 'red', end: 12, start: 3 }], recited, palette, ink);

    expect(spans.map((span) => span.text).join('')).toBe(text);
  });

  it('gives the recited word its own style and no tajweed colour', () => {
    const runs = [{ colour: 'darkblue' as const, end: TEXT.length, start: 0 }];
    const spans = paragraphSpans(TEXT, 2, runs, recited, palette, ink);
    const word = spans.find((span) => span.text === 'beta');

    expect(word).toEqual({ background: 'recited-wash', color: 'recited-ink', separate: false, text: 'beta' });
    expect(spans.filter((span) => span !== word).every((span) => span.color === palette.darkblue)).toBe(true);
  });

  it('splits a run that starts and ends inside a word', () => {
    // The run covers "lph" of "alpha", so the word splits into three spans, all in the text.
    const spans = paragraphSpans(TEXT, 0, [{ colour: 'gold', end: 4, start: 1 }], null, palette, ink);

    expect(spans).toEqual([
      { background: null, color: ink, separate: false, text: 'a' },
      { background: null, color: palette.gold, separate: false, text: 'lph' },
      { background: null, color: ink, separate: false, text: 'a beta gamma delta' },
    ]);
  });

  it('draws one ink span when there are no runs and no word is recited', () => {
    const spans = paragraphSpans(TEXT, 0, [], null, palette, ink);

    expect(spans).toEqual([{ background: null, color: ink, separate: false, text: TEXT }]);
  });

  it('colours a word by its run when no word is recited', () => {
    const spans = paragraphSpans(TEXT, 2, [{ colour: 'green', end: 5, start: 0 }], null, palette, ink);

    expect(spans[0]).toEqual({ background: null, color: palette.green, separate: false, text: 'alpha' });
  });
});

describe('recitedRange', () => {
  it('gives the UTF-16 offsets of the recited word', () => {
    expect(recitedRange(TEXT, 2)).toEqual({ end: 10, start: 6 });
  });

  it('counts past a token without a letter, as the word count does', () => {
    expect(recitedRange('alpha - beta', 2)).toEqual({ end: 12, start: 8 });
  });

  it('is null when the position is past the last word', () => {
    expect(recitedRange(TEXT, 9)).toBeNull();
  });
});

// The "Allah" glyph: lam, lam, shadda, fatha, heh (one ligature in the Hafs font, feature calt).
const ALLAH = '\u0644\u0644\u0651\u064E\u0647';
const ALLAH_TEXT = `a ${ALLAH} b`;
const ALLAH_START = 2;

function separateText(spans: ReturnType<typeof paragraphSpans>): string {
  return spans
    .filter((span) => span.separate)
    .map((span) => span.text)
    .join('');
}

describe('the Allah ligature (calt)', () => {
  it('cuts the whole match when a run starts on the second lam, and draws only that match separate', () => {
    const runs = [{ colour: 'gold' as const, end: ALLAH_START + ALLAH.length, start: ALLAH_START + 1 }];
    const spans = paragraphSpans(ALLAH_TEXT, 0, runs, null, palette, ink);

    expect(separateText(spans)).toBe(ALLAH);
    expect(spans.map((span) => span.text).join('')).toBe(ALLAH_TEXT);
  });

  it('draws nothing separate when no run starts or ends inside the match', () => {
    const runs = [{ colour: 'gold' as const, end: ALLAH_START, start: 0 }];
    const spans = paragraphSpans(ALLAH_TEXT, 0, runs, null, palette, ink);

    expect(spans.every((span) => !span.separate)).toBe(true);
    expect(separateRanges(quranGlyphs(ALLAH_TEXT), quranGlyphRuns(ALLAH_TEXT, runs))).toEqual([]);
  });

  it('marks the same separate ranges whether or not the word is recited', () => {
    const runs = [{ colour: 'gold' as const, end: ALLAH_START + ALLAH.length, start: ALLAH_START + 1 }];
    const plain = paragraphSpans(ALLAH_TEXT, 0, runs, null, palette, ink);
    const recitedWord = paragraphSpans(ALLAH_TEXT, 2, runs, recited, palette, ink);

    expect(separateText(recitedWord)).toBe(separateText(plain));
    expect(recitedWord.map((span) => span.text).join('')).toBe(quranGlyphs(ALLAH_TEXT));
  });

  it('keeps the drawn text whole in every case', () => {
    const runs = [{ colour: 'gold' as const, end: ALLAH_START + ALLAH.length, start: ALLAH_START + 1 }];

    expect(paragraphSpans(ALLAH_TEXT, 3, runs, recited, palette, ink).map((span) => span.text).join('')).toBe(
      quranGlyphs(ALLAH_TEXT),
    );
  });

  it('finds a seed verse whose run starts on the second lam, and its spans cover exactly the match', () => {
    const seed = new DatabaseSync(join(process.cwd(), 'assets/db/tanzil-seed.db'), { readOnly: true });
    const colours = new DatabaseSync(join(process.cwd(), 'assets/db/tajweed.db'), { readOnly: true });
    try {
      const verses = seed.prepare('SELECT id, text_uthmani FROM verses').all() as { id: number; text_uthmani: string }[];
      const runsByVerse = new Map(
        (colours.prepare('SELECT verse_id, runs FROM verse_colours').all() as { verse_id: number; runs: string }[]).map(
          (row) => [row.verse_id, row.runs],
        ),
      );
      let found: { text: string; runs: ReturnType<typeof parseTajweedRuns> } | null = null;
      for (const verse of verses) {
        const runs = parseTajweedRuns(runsByVerse.get(verse.id) ?? '');
        const drawn = quranGlyphs(verse.text_uthmani);
        const ranges = separateRanges(drawn, quranGlyphRuns(verse.text_uthmani, runs));
        if (ranges.some((range) => runs.some((run) => run.start === range.start + 1))) {
          found = { runs, text: verse.text_uthmani };
          break;
        }
      }
      expect(found).not.toBeNull();
      if (found === null) {
        return;
      }
      const drawn = quranGlyphs(found.text);
      const ranges = separateRanges(drawn, quranGlyphRuns(found.text, found.runs));
      const spans = paragraphSpans(found.text, 0, found.runs, null, palette, ink);
      expect(spans.map((span) => span.text).join('')).toBe(drawn);
      expect(separateText(spans)).toBe(ranges.map((range) => drawn.slice(range.start, range.end)).join(''));
    } finally {
      seed.close();
      colours.close();
    }
  });
});
