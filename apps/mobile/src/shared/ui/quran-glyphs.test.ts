import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

import { parseTajweedRuns } from '@/features/reader/tajweed/tajweed-runs';

import { quranGlyphRuns, quranGlyphs, quranGlyphWords } from './quran-glyphs';

// Every rule of the glyph map (ADR 0142), with \u escapes so the expectations read as codepoints.
const SUKUN = '\u0652';
const CIRCLE = '\u06DF';
const ISHMAM = '\u06EB';
const SMALL_SEEN = '\u06E3';
const SHADDA = '\u0651';
const FATHA = '\u064E';
const TATWEEL = '\u0640';
const HAMZA_ABOVE = '\u0654';
const MADDA = '\u0653';
const ALEF = '\u0627';
const ZWNJ = '\u200C';
const SUPERSCRIPT_ALEF = '\u0670';
const HAMZA = '\u0621';
const SEQUENTIAL_TANWEEN = { '\u064B': '\u0657', '\u064C': '\u065E', '\u064D': '\u0656' } as const;

const seedPath = join(process.cwd(), 'assets/db/tanzil-seed.db');
const tajweedPath = join(process.cwd(), 'assets/db/tajweed.db');

type VerseRow = { id: number; text_uthmani: string };

function seedVerses(): VerseRow[] {
  const db = new DatabaseSync(seedPath, { readOnly: true });
  try {
    return db.prepare('SELECT id, text_uthmani FROM verses ORDER BY id').all() as unknown as VerseRow[];
  } finally {
    db.close();
  }
}

describe('quranGlyphs', () => {
  describe('tanween', () => {
    it.each([
      ['\u064B', '\u064E'],
      ['\u064C', '\u064F'],
      ['\u064D', '\u0650'],
    ])('becomes a single vowel before a final mark (%s)', (tanween, vowel) => {
      expect(quranGlyphs(`${tanween}${'\u06E2'}`)).toBe(`${vowel}\u06E2`);
      expect(quranGlyphs(`${tanween}${SHADDA}\u06ED`)).toBe(`${vowel}${SHADDA}\u06ED`);
    });

    it.each(Object.entries(SEQUENTIAL_TANWEEN))('takes the sequential form before a letter (%s)', (tanween, form) => {
      expect(quranGlyphs(`${tanween} \u0628`)).toBe(`${form} \u0628`);
    });

    it('keeps the plain tanween before a letter from the keep list', () => {
      for (const letter of ['\u0623', '\u0621', '\u0625', '\u0624', '\u0626', '\u0647', '\u0639', '\u062D', '\u063A', '\u062E', '\u0671']) {
        expect(quranGlyphs(`\u064B ${letter}`)).toBe(`\u064B ${letter}`);
      }
    });

    it('keeps the tanween when no letter follows, or at the end of the text', () => {
      expect(quranGlyphs('\u064B')).toBe('\u064B');
      expect(quranGlyphs('\u064B ')).toBe('\u064B ');
    });

    it('looks past the space and any mark to the first letter of the next word', () => {
      expect(quranGlyphs(`\u064B \u06E1\u0628`)).toBe(`\u0657 \u06E1\u0628`);
    });
  });

  describe('lam with hamza-alef', () => {
    it('draws the alef with hamza and madda, and two non-joiners, keeping the lam', () => {
      const stored = `\u0644${TATWEEL}${HAMZA_ABOVE}${FATHA}${ALEF}`;
      expect(quranGlyphs(stored)).toBe(`\u0644\u0623${MADDA}${ZWNJ}${ZWNJ}`);
    });

    it('keeps up to two marks on the lam', () => {
      const stored = `\u0644${SHADDA}${FATHA}${TATWEEL}${HAMZA_ABOVE}${FATHA}${ALEF}`;
      expect(quranGlyphs(stored)).toBe(`\u0644${SHADDA}${FATHA}\u0623${MADDA}${ZWNJ}${ZWNJ}`);
    });

    it('applies the sukun map to a sukun on the lam, since that mark is not part of the match', () => {
      const stored = `\u0644${SUKUN}${TATWEEL}${HAMZA_ABOVE}${FATHA}${ALEF}`;
      expect(quranGlyphs(stored)).toBe(`\u0644\u06E1\u0623${MADDA}${ZWNJ}${ZWNJ}`);
    });
  });

  describe('superscript alef with hamza and sukun (2:72)', () => {
    it('draws the hamza plain and the sukun as the font sukun, 06E1', () => {
      expect(quranGlyphs(`${SUPERSCRIPT_ALEF}${HAMZA_ABOVE}${SUKUN}`)).toBe(`${SUPERSCRIPT_ALEF}${HAMZA}\u06E1`);
    });
  });

  describe('single marks', () => {
    it('maps the sukun to 06E1, the circle to the sukun, and the ishmam and small seen', () => {
      expect(quranGlyphs(SUKUN)).toBe('\u06E1');
      expect(quranGlyphs(CIRCLE)).toBe(SUKUN);
      expect(quranGlyphs(ISHMAM)).toBe('\u06EC');
      expect(quranGlyphs(SMALL_SEEN)).toBe('\u06DC');
    });

    it('is not idempotent: a second application maps the chain on (06DF, 0652, 06E1)', () => {
      expect(quranGlyphs(CIRCLE)).toBe(SUKUN);
      expect(quranGlyphs(quranGlyphs(CIRCLE))).toBe('\u06E1');
    });

    it('leaves letters, spaces and other marks as they are', () => {
      expect(quranGlyphs('\u0628 \u0645\u0650\u0646')).toBe('\u0628 \u0645\u0650\u0646');
    });
  });

  describe('the seed (all 6,236 verses)', () => {
    const verses = seedVerses();

    it('has the verses the checks below walk', () => {
      expect(verses).toHaveLength(6236);
    });

    it('keeps the length and the spaces at the same indexes', () => {
      for (const { text_uthmani: stored } of verses) {
        const drawn = quranGlyphs(stored);
        expect(drawn.length).toBe(stored.length);
        for (let index = 0; index < stored.length; index += 1) {
          if (stored[index] === ' ') {
            expect(drawn[index]).toBe(' ');
          }
        }
      }
    });

    it('changes a letter only at an alef or tatweel of a lam-alef', () => {
      for (const { text_uthmani: stored } of verses) {
        const drawn = quranGlyphs(stored);
        for (let index = 0; index < stored.length; index += 1) {
          if (/\p{L}/u.test(stored[index] ?? '') && drawn[index] !== stored[index]) {
            expect([ALEF, TATWEEL]).toContain(stored[index]);
          }
        }
      }
    });

    it('leaves none of the three marks the font has no glyph for', () => {
      for (const { text_uthmani: stored } of verses) {
        const drawn = quranGlyphs(stored);
        expect(drawn).not.toContain(CIRCLE);
        expect(drawn).not.toContain(ISHMAM);
        expect(drawn).not.toContain(SMALL_SEEN);
      }
    });

    it('draws a sukun 0652 only where the stored text has the circle 06DF', () => {
      for (const { text_uthmani: stored } of verses) {
        const drawn = quranGlyphs(stored);
        for (let index = 0; index < drawn.length; index += 1) {
          if (drawn[index] === SUKUN) {
            expect(stored[index]).toBe(CIRCLE);
          }
        }
      }
    });

    it('joins to the same text as the words drawn together', () => {
      for (const { text_uthmani: stored } of verses) {
        const words = stored.split(' ');
        expect(quranGlyphWords(words).join(' ')).toBe(quranGlyphs(stored));
      }
    });
  });
});

describe('quranGlyphWords', () => {
  it('cuts the drawn text back to each word, keeping the context across words', () => {
    const words = ['\u064B', '\u0628\u0643'];
    const drawn = quranGlyphWords(words);

    expect(drawn).toEqual(['\u0657', '\u0628\u0643']);
    expect(drawn.map((word) => word.length)).toEqual(words.map((word) => word.length));
  });
});

describe('quranGlyphRuns', () => {
  // The lam-alef at 0..4: the alef is index 4, the visible madda sits on index 2.
  const LAM_ALEF = `\u0644${TATWEEL}${HAMZA_ABOVE}${FATHA}${ALEF} x`;

  it('moves a run that starts on the alef to the madda, and keeps its end', () => {
    const runs = quranGlyphRuns(LAM_ALEF, [{ colour: 'red', end: 6, start: 4 }]);

    expect(runs).toEqual([{ colour: 'red', end: 6, start: 2 }]);
  });

  it('does not move a run that would overlap the run before it', () => {
    const runs = quranGlyphRuns(LAM_ALEF, [
      { colour: 'red', end: 3, start: 0 },
      { colour: 'green', end: 6, start: 4 },
    ]);

    expect(runs).toEqual([
      { colour: 'red', end: 3, start: 0 },
      { colour: 'green', end: 6, start: 4 },
    ]);
  });

  it('leaves the other runs unchanged, and the count unchanged', () => {
    const runs = [{ colour: 'red' as const, end: 1, start: 0 }, { colour: 'blue' as const, end: 9, start: 7 }];

    expect(quranGlyphRuns(LAM_ALEF, runs)).toEqual(runs);
  });

  describe('the tajweed data (all verses)', () => {
    const db = new DatabaseSync(tajweedPath, { readOnly: true });
    const verses = seedVerses();
    const rows = db.prepare('SELECT verse_id, runs FROM verse_colours').all() as unknown as {
      verse_id: number;
      runs: string;
    }[];
    const storedById = new Map(verses.map((verse) => [verse.id, verse.text_uthmani]));
    afterAll(() => db.close());

    it('keeps the run count, never overlaps, and never leaves a run on the non-joiners only', () => {
      let checked = 0;
      for (const row of rows) {
        const stored = storedById.get(row.verse_id);
        if (stored === undefined) {
          continue;
        }
        const runs = parseTajweedRuns(row.runs);
        const moved = quranGlyphRuns(stored, runs);
        const drawn = quranGlyphs(stored);
        expect(moved).toHaveLength(runs.length);
        let previousEnd = 0;
        for (const run of moved) {
          expect(run.start).toBeGreaterThanOrEqual(previousEnd);
          expect(run.end).toBeGreaterThan(run.start);
          expect(drawn.slice(run.start, run.end).replace(/\u200C/g, '')).not.toBe('');
          previousEnd = run.end;
        }
        checked += 1;
      }
      expect(checked).toBeGreaterThan(0);
    });
  });
});

describe('quranGlyphs on input that is not a verse', () => {
  it.each([
    ['empty string', ''],
    ['a single mark', '\u064B'],
    ['a single sukun', '\u0652'],
    ['Latin text', 'Hello, world 123'],
    ['an emoji (a surrogate pair)', '\u{1F54C} \u{1F932}'],
    ['a lone surrogate', '\uD83D'],
    ['a mix of marks and Latin', 'a\u0652 b\u064B c'],
  ])('does not throw and keeps the length (%s)', (_name, input) => {
    expect(() => quranGlyphs(input)).not.toThrow();
    expect(quranGlyphs(input)).toHaveLength(input.length);
  });

  it('leaves Latin and emoji exactly as they are', () => {
    expect(quranGlyphs('Hello, world 123')).toBe('Hello, world 123');
    expect(quranGlyphs('\u{1F54C}')).toBe('\u{1F54C}');
  });

  it('gives the empty string for the empty string, in the word form too', () => {
    expect(quranGlyphs('')).toBe('');
    expect(quranGlyphWords([''])).toEqual(['']);
    expect(quranGlyphWords([])).toEqual([]);
  });
});
