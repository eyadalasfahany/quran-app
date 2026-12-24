import type { ChapterRecord } from '@/features/reader/data/chapters';

import type { JuzStart } from './juz';

// Arabic-Indic and Persian digits typed into the index search count as numbers.
const toLatinDigits = (text: string): string =>
  text.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660)).replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0));

// Harakat, tatweel and hamza-carrying alif forms are ignored, so «الاسراء» finds «الإسراء». Only the query and the
// names are compared; nothing here is shown.
const fold = (text: string): string =>
  text
    .replace(/[ً-ٰٟـ]/g, '')
    .replace(/[إأآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .toLowerCase()
    .trim();

/** Surahs whose name contains the query, whose number it is, or that span the page it names. */
export function filterChapters(chapters: readonly ChapterRecord[], query: string): ChapterRecord[] {
  const q = fold(toLatinDigits(query));
  if (q === '') return [...chapters];
  if (/^\d+$/.test(q)) {
    const n = Number(q);
    return chapters.filter((c) => c.id === n || (c.pageStart <= n && n <= c.pageEnd));
  }
  return chapters.filter((c) => [c.nameArabic, c.nameSimple, c.nameEn].some((name) => fold(name).includes(q)));
}

/** Ajza (or ahzab, by `numberOf`) whose number is the query or that start in a surah whose name contains it. */
export function filterStarts<T extends JuzStart>(starts: readonly T[], query: string, numberOf: (start: T) => number): T[] {
  const q = fold(toLatinDigits(query));
  if (q === '') return [...starts];
  if (/^\d+$/.test(q)) return starts.filter((s) => numberOf(s) === Number(q));
  return starts.filter((s) => [s.chapterNameArabic, s.chapterNameSimple].some((name) => fold(name).includes(q)));
}
