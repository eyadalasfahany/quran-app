import { themes } from '@/core/theme';

import { paragraphSpans, recitedRange } from './tajweed-paragraph';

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

    expect(word).toEqual({ background: 'recited-wash', color: 'recited-ink', text: 'beta' });
    expect(spans.filter((span) => span !== word).every((span) => span.color === palette.darkblue)).toBe(true);
  });

  it('splits a run that starts and ends inside a word', () => {
    // The run covers "lph" of "alpha", so the word splits into three spans, all in the text.
    const spans = paragraphSpans(TEXT, 0, [{ colour: 'gold', end: 4, start: 1 }], null, palette, ink);

    expect(spans).toEqual([
      { background: null, color: ink, text: 'a' },
      { background: null, color: palette.gold, text: 'lph' },
      { background: null, color: ink, text: 'a beta gamma delta' },
    ]);
  });

  it('draws one ink span when there are no runs and no word is recited', () => {
    const spans = paragraphSpans(TEXT, 0, [], null, palette, ink);

    expect(spans).toEqual([{ background: null, color: ink, text: TEXT }]);
  });

  it('colours a word by its run when no word is recited', () => {
    const spans = paragraphSpans(TEXT, 2, [{ colour: 'green', end: 5, start: 0 }], null, palette, ink);

    expect(spans[0]).toEqual({ background: null, color: palette.green, text: 'alpha' });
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
