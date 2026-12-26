import { bookChapters, booksOf, parseChapterIndex, parseWorshipBook } from './bookLookup';

describe('parseWorshipBook', () => {
  it('returns the booklet a known id names', () => {
    expect(parseWorshipBook('tahqiq')?.id).toBe('tahqiq');
  });

  it('returns null for an unknown id, a non-string or nothing', () => {
    expect(parseWorshipBook('FIXTURE-missing')).toBeNull();
    expect(parseWorshipBook(42)).toBeNull();
    expect(parseWorshipBook(undefined)).toBeNull();
    expect(parseWorshipBook(['tahqiq'])).toBeNull();
  });
});

describe('booksOf', () => {
  it('lists a guide\'s booklets in catalogue order', () => {
    expect(booksOf('umrah').map((book) => book.id)).toEqual(['umrahAdiya', 'sifatUmrah', 'tahqiq', 'manhaj']);
    expect(booksOf('hajj').map((book) => book.id)).toEqual(['hajjAdiya', 'khatwa', 'tahqiq', 'manhaj', 'akhta']);
  });

  it('is empty for siyam', () => {
    expect(booksOf('siyam')).toEqual([]);
  });
});

describe('bookChapters', () => {
  it('returns the chapters of a text booklet, and none for a booklet of pictures', () => {
    const tahqiq = parseWorshipBook('tahqiq');
    const khatwa = parseWorshipBook('khatwa');
    expect(tahqiq).not.toBeNull();
    expect(bookChapters(tahqiq!).length).toBe(17);
    expect(bookChapters(khatwa!)).toEqual([]);
  });
});

describe('parseChapterIndex', () => {
  it('reads a chapter in range, counted from 0', () => {
    expect(parseChapterIndex('0', 3)).toBe(0);
    expect(parseChapterIndex('2', 3)).toBe(2);
    expect(parseChapterIndex(['1'], 3)).toBe(1);
  });

  it('returns null for an index out of range, a fraction, a sign or nothing', () => {
    expect(parseChapterIndex('3', 3)).toBeNull();
    expect(parseChapterIndex('-1', 3)).toBeNull();
    expect(parseChapterIndex('1.5', 3)).toBeNull();
    expect(parseChapterIndex('x', 3)).toBeNull();
    expect(parseChapterIndex(undefined, 3)).toBeNull();
    expect(parseChapterIndex('0', 0)).toBeNull();
  });
});
