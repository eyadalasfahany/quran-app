import { bookPagePath, bookPageUrl } from './bookPages';

describe('booklet page files', () => {
  it('names a page with two digits from 01, under the booklet id', () => {
    expect(bookPagePath('khatwa', 1)).toBe('khatwa/01.webp');
    expect(bookPagePath('khatwa', 12)).toBe('khatwa/12.webp');
    expect(bookPagePath('khatwa', 99)).toBe('khatwa/99.webp');
  });

  it('serves each page from the books folder of Taybah\'s audio host', () => {
    expect(bookPageUrl('hajjAdiya', 7)).toBe('https://audio.taybah-app.com/guide/books/v1/hajjAdiya/07.webp');
  });

  it('refuses a page outside 1 to 99 or a fraction', () => {
    expect(() => bookPagePath('khatwa', 0)).toThrow(RangeError);
    expect(() => bookPagePath('khatwa', 100)).toThrow(RangeError);
    expect(() => bookPagePath('khatwa', 1.5)).toThrow(RangeError);
  });
});
