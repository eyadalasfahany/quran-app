import { READING_COLUMN_MAX, readingColumnWidth } from './layout';

describe('reading column width', () => {
  it('fills a narrow window and caps at 720', () => {
    expect(readingColumnWidth(390)).toBe(390);
    expect(readingColumnWidth(1366)).toBe(READING_COLUMN_MAX);
  });
});
