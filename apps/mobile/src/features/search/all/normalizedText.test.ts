import { normalizeForSearch } from '@/core/text/normalizeForSearch';

import { normalizeWithMap, queryWords } from './normalizedText';

/** The reference: `normalizeForSearch`, lower-cased for Latin. */
const referenceNorm = (original: string) => normalizeForSearch(original).toLowerCase();

const SAMPLE = '  ‏«اللَّهُمَّ» أَمِينَ   ـ الحَجُّ،  Hajj ٱلْعُمْرَةُ مدرسة  ';

describe('normalizeWithMap', () => {
  it('gives the same text as normalizeForSearch, lower-cased', () => {
    expect(normalizeWithMap(SAMPLE).norm).toBe(referenceNorm(SAMPLE));
    expect(normalizeWithMap('إبراهيم ـ مدرسة').norm).toBe(referenceNorm('إبراهيم ـ مدرسة'));
  });

  it('maps every unit back to the original character, and marks belong to their letter', () => {
    const original = 'بِعَرَفَاتٍ ٱلحَجّ';
    const mapped = normalizeWithMap(original);
    expect(mapped.norm).toBe('بعرفات الحج');
    const word = mapped.norm.slice(0, 6);
    expect(original.slice(mapped.starts[0], mapped.ends[5])).toBe('بِعَرَفَاتٍ');
    expect(original.slice(mapped.starts[7], mapped.ends[10])).toBe('ٱلحَجّ');
    expect(word).toBe('بعرفات');
  });

  it('keeps the start and end arrays the length of the normalised text', () => {
    const mapped = normalizeWithMap(SAMPLE);
    expect(mapped.starts.length).toBe(mapped.norm.length);
    expect(mapped.ends.length).toBe(mapped.norm.length);
  });

  it('lower-cases Latin letters and keeps the original characters in the map', () => {
    const mapped = normalizeWithMap('HAJJ Guide');
    expect(mapped.norm).toBe('hajj guide');
    expect(mapped.starts[0]).toBe(0);
    expect(mapped.ends[9]).toBe(10);
  });

  it('gives an empty text for spaces and marks only', () => {
    expect(normalizeWithMap('  \u064B  ').norm).toBe('');
  });
});

describe('queryWords', () => {
  it('splits a query into normalised words, like the text', () => {
    expect(queryWords('  عَرَفَات   Hajj ')).toEqual(['عرفات', 'hajj']);
    expect(queryWords('   ')).toEqual([]);
  });

  it('reads the same words as normalizeForSearch', () => {
    expect(queryWords('الحج والعمرة')).toEqual(normalizeForSearch('الحج والعمرة').split(' '));
  });
});
