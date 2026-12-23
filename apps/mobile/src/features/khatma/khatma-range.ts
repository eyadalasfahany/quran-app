import type { TFunction } from 'i18next';

import type { SqlExecutor } from '@/core/db/sql-executor';
import { formatNumber, type Locale } from '@/core/i18n';
import { chapterDisplayName, getChapter } from '@/features/reader/data/chapters';
import { getVerseRange } from '@/features/reader/data/verses';

import { LAST_VERSE_ID } from './data/model';

export type KhatmaRange = { startVerseId: number; endVerseId: number };
export type RangeUnit = 'juz' | 'surah';

const UNIT_COLUMN: Record<RangeUnit, string> = { juz: 'juz', surah: 'chapter_id' };

/** The first and last verse of units `from` to `to` (juz 1-30, or surah 1-114), both included. */
export function unitRange(executor: SqlExecutor, unit: RangeUnit, from: number, to: number): KhatmaRange | null {
  const row = executor.get<{ startVerseId: number | null; endVerseId: number | null }>(
    `SELECT min(id) AS startVerseId, max(id) AS endVerseId FROM verses WHERE ${UNIT_COLUMN[unit]} BETWEEN ? AND ?`,
    [from, to],
  );
  return row === undefined || row.startVerseId === null || row.endVerseId === null
    ? null
    : { startVerseId: row.startVerseId, endVerseId: row.endVerseId };
}

export function isWholeMushaf(range: KhatmaRange): boolean {
  return range.startVerseId === 1 && range.endVerseId === LAST_VERSE_ID;
}

/** The units a range covers exactly, or null when it starts or ends inside one. */
export function rangeUnits(
  executor: SqlExecutor,
  unit: RangeUnit,
  range: KhatmaRange,
): { from: number; to: number } | null {
  const start = getVerseRange(executor, range.startVerseId, range.startVerseId)[0];
  const end = getVerseRange(executor, range.endVerseId, range.endVerseId)[0];
  if (start === undefined || end === undefined) {
    return null;
  }
  const from = unit === 'juz' ? start.juz : start.chapterId;
  const to = unit === 'juz' ? end.juz : end.chapterId;
  const exact = unitRange(executor, unit, from, to);
  return exact?.startVerseId === range.startVerseId && exact.endVerseId === range.endVerseId ? { from, to } : null;
}

/** «هود ٩٧»: a verse's surah and number. Empty when it does not resolve. */
export function versePlace(executor: SqlExecutor, verseId: number, t: TFunction, locale: Locale): string {
  const verse = getVerseRange(executor, verseId, verseId)[0];
  const chapter = verse === undefined ? undefined : getChapter(executor, verse.chapterId);
  if (verse === undefined || chapter === undefined) {
    return '';
  }
  return t('khatma.wirdPlace', {
    surah: chapterDisplayName(chapter, locale),
    ayah: formatNumber(verse.verseNumber, locale),
  });
}

/** What a khatma covers: the whole mushaf, its juz, its surahs, or from one ayah to another. */
export function rangeLabel(executor: SqlExecutor, range: KhatmaRange, t: TFunction, locale: Locale): string {
  if (isWholeMushaf(range)) {
    return t('khatma.range.whole');
  }
  const juz = rangeUnits(executor, 'juz', range);
  if (juz !== null) {
    const from = formatNumber(juz.from, locale);
    return juz.from === juz.to
      ? t('khatma.range.juz', { number: from })
      : t('khatma.range.juzSpan', { from, to: formatNumber(juz.to, locale) });
  }
  const surah = rangeUnits(executor, 'surah', range);
  if (surah !== null) {
    const name = (id: number) => {
      const chapter = getChapter(executor, id);
      return chapter === undefined ? '' : chapterDisplayName(chapter, locale);
    };
    return surah.from === surah.to
      ? name(surah.from)
      : t('khatma.range.surahSpan', { from: name(surah.from), to: name(surah.to) });
  }
  return t('khatma.wirdRange', {
    from: versePlace(executor, range.startVerseId, t, locale),
    to: versePlace(executor, range.endVerseId, t, locale),
  });
}
