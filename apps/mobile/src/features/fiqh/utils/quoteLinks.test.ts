import type { FiqhQuoteLink } from '../api/fiqh-api';

import { textLinks } from './quoteLinks';

// Placeholder text only (ADR 0106). The emoji is one code point and two UTF-16 units.
const QUOTE = 'أ😀ب تجريبي';
const LABEL = () => 'تسمية تجريبية';

function ayah(start: number, end: number, verseKey = '1:1'): FiqhQuoteLink {
  return { kind: 'ayah', start, end, verse_key: verseKey, collection: null, hadith_number: null };
}

function hadith(start: number, end: number, collection = 'bukhari', hadithNumber = '1'): FiqhQuoteLink {
  return { kind: 'hadith', start, end, verse_key: null, collection, hadith_number: hadithNumber };
}

describe('textLinks', () => {
  it('returns no links when links are missing, null or empty', () => {
    expect(textLinks(QUOTE, undefined, 1, LABEL)).toEqual([]);
    expect(textLinks(QUOTE, null, 1, LABEL)).toEqual([]);
    expect(textLinks(QUOTE, [], 1, LABEL)).toEqual([]);
  });

  it('converts code points to UTF-16 offsets and adds the prefix', () => {
    // Code point 2 (ب) is at UTF-16 index 3 because the emoji takes two units; the prefix adds one more.
    const [converted] = textLinks(QUOTE, [ayah(2, 3)], 1, LABEL);
    expect(converted).toEqual({ start: 4, end: 5, link: ayah(2, 3), label: 'تسمية تجريبية' });
  });

  it('maps a link covering the emoji to its two UTF-16 units', () => {
    const [converted] = textLinks(QUOTE, [hadith(1, 2)], 0, LABEL);
    expect(converted).toMatchObject({ start: 1, end: 3 });
  });

  it('maps a link over the whole quote to the full UTF-16 length', () => {
    const codePoints = Array.from(QUOTE).length;
    const [converted] = textLinks(QUOTE, [ayah(0, codePoints)], 0, LABEL);
    expect(converted).toMatchObject({ start: 0, end: QUOTE.length });
  });

  it.each([
    ['an unknown kind', { ...ayah(0, 2), kind: 'other' as 'ayah' }],
    ['a non-integer start', ayah(1.5, 3)],
    ['a non-integer end', ayah(1, 3.2)],
    ['a negative start', ayah(-1, 3)],
    ['an empty range', ayah(2, 2)],
    ['a reversed range', ayah(4, 2)],
    ['an end past the quote', ayah(0, Array.from(QUOTE).length + 1)],
    ['an ayah without a verse key', { ...ayah(0, 2), verse_key: null }],
    ['a hadith without a collection', { ...hadith(0, 2), collection: null }],
    ['a hadith without a number', { ...hadith(0, 2), hadith_number: null }],
  ])('drops a link with %s', (_label, bad) => {
    expect(textLinks(QUOTE, [bad], 1, LABEL)).toEqual([]);
  });

  it('keeps a valid link next to a dropped one', () => {
    const result = textLinks(QUOTE, [ayah(-1, 2), ayah(2, 3)], 1, LABEL);
    expect(result.map((item) => item.link)).toEqual([ayah(2, 3)]);
  });

  it('drops a later link that overlaps an earlier one, and keeps adjacent links', () => {
    const result = textLinks(QUOTE, [ayah(0, 3, '1:1'), ayah(2, 4, '1:2'), ayah(3, 5, '1:3')], 0, LABEL);
    expect(result.map((item) => item.link.verse_key)).toEqual(['1:1', '1:3']);
  });

  it('sorts links by start before it checks for overlap', () => {
    const result = textLinks(QUOTE, [ayah(3, 5, '1:3'), ayah(0, 2, '1:1')], 0, LABEL);
    expect(result.map((item) => item.start)).toEqual([0, 4]);
  });

  it('drops a link whose label is null (an unknown collection or surah)', () => {
    const labelFor = (link: FiqhQuoteLink) => (link.kind === 'hadith' ? null : 'تسمية تجريبية');
    const result = textLinks(QUOTE, [hadith(0, 1), ayah(2, 3)], 0, labelFor);
    expect(result.map((item) => item.link.kind)).toEqual(['ayah']);
  });

  it('never throws on a malformed entry', () => {
    expect(() => textLinks(QUOTE, [null as unknown as FiqhQuoteLink, 'x' as unknown as FiqhQuoteLink], 1, LABEL)).not.toThrow();
    expect(textLinks(QUOTE, [null as unknown as FiqhQuoteLink], 1, LABEL)).toEqual([]);
  });
});
