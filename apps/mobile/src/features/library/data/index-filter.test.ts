import type { ChapterRecord } from '@/features/reader/data/chapters';

import { filterChapters, filterStarts } from './index-filter';
import type { JuzStart } from './juz';

const chapter = (id: number, nameArabic: string, nameSimple: string, pageStart: number, pageEnd: number) =>
  ({ id, nameArabic, nameSimple, nameEn: nameSimple, pageStart, pageEnd }) as ChapterRecord;

const chapters = [chapter(1, 'الفاتحة', 'Al-Fatihah', 1, 1), chapter(2, 'البقرة', 'Al-Baqarah', 2, 49), chapter(17, 'الإسراء', 'Al-Isra', 282, 293)];
const starts = [
  { juz: 1, verseKey: '1:1', chapterNameArabic: 'الفاتحة', chapterNameSimple: 'Al-Fatihah', verseNumber: 1 },
  { juz: 15, verseKey: '17:1', chapterNameArabic: 'الإسراء', chapterNameSimple: 'Al-Isra', verseNumber: 1 },
] as JuzStart[];

describe('index filter', () => {
  it('keeps everything for an empty query', () => {
    expect(filterChapters(chapters, '  ')).toHaveLength(3);
    expect(filterStarts(starts, '', (start) => start.juz)).toHaveLength(2);
  });

  it('finds a surah by its Arabic name without the hamza, or its English name', () => {
    expect(filterChapters(chapters, 'الاسراء').map((c) => c.id)).toEqual([17]);
    expect(filterChapters(chapters, 'baqarah').map((c) => c.id)).toEqual([2]);
  });

  it('reads a number as the surah number or a page inside the surah, in either digits', () => {
    expect(filterChapters(chapters, '٢').map((c) => c.id)).toEqual([2]);
    expect(filterChapters(chapters, '285').map((c) => c.id)).toEqual([17]);
  });

  it('finds a juz by its number or the surah it starts in', () => {
    expect(filterStarts(starts, '١٥', (start) => start.juz).map((s) => s.juz)).toEqual([15]);
    expect(filterStarts(starts, 'الفاتحه', (start) => start.juz).map((s) => s.juz)).toEqual([1]);
  });
});
