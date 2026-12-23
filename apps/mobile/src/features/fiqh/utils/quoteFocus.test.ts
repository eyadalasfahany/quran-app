import { focusRangeInText } from './quoteFocus';

// Placeholder text only (ADR 0106). The emoji is a non-BMP character: one code point, two UTF-16 units.
const QUOTE = 'أ😀ب تجريبي';

describe('focusRangeInText', () => {
  it('returns null when there is no focus (old saved turns carry no field)', () => {
    expect(focusRangeInText(QUOTE, null, 1)).toBeNull();
    expect(focusRangeInText(QUOTE, undefined, 1)).toBeNull();
  });

  it('maps code points to UTF-16 units, past a non-BMP character', () => {
    // Code points: أ(0) 😀(1) ب(2) ' '(3) ...; the letter ب is at code point 2, but at UTF-16 index 3 (the emoji takes 2).
    expect(focusRangeInText(QUOTE, { start: 2, end: 3 }, 0)).toEqual({ start: 3, end: 4 });
  });

  it('counts the emoji as one code point, so the whole quote maps to its full UTF-16 length', () => {
    const codePoints = Array.from(QUOTE).length;
    expect(codePoints).toBe(QUOTE.length - 1);
    expect(focusRangeInText(QUOTE, { start: 0, end: codePoints }, 0)).toEqual({ start: 0, end: QUOTE.length });
  });

  it('adds the prefix length, as the shown text starts with the guillemet', () => {
    expect(focusRangeInText(QUOTE, { start: 0, end: 1 }, 1)).toEqual({ start: 1, end: 2 });
  });

  it('covers the emoji itself as one code point (two UTF-16 units) and adds the prefix', () => {
    // The emoji is code point 1: units 1..3 in the quote, 2..4 once the » prefix is added.
    expect(focusRangeInText(QUOTE, { start: 1, end: 2 }, 1)).toEqual({ start: 2, end: 4 });
  });

  it.each([
    ['a non-integer start', { start: 1.5, end: 3 }],
    ['a non-integer end', { start: 1, end: 3.2 }],
    ['a negative start', { start: -1, end: 3 }],
    ['an empty range', { start: 2, end: 2 }],
    ['a reversed range', { start: 4, end: 2 }],
    ['an end past the quote', { start: 0, end: Array.from(QUOTE).length + 1 }],
    ['NaN', { start: Number.NaN, end: 3 }],
  ])('returns null for %s', (_label, focus) => {
    expect(focusRangeInText(QUOTE, focus, 1)).toBeNull();
  });
});
