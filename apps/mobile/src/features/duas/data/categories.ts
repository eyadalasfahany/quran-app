import type { SqlExecutor } from '@/core/db/sql-executor';
import { listHisnDuaEntries, type QuranPreviewRef } from '@/features/azkar/data';
import { getCollection, listBookHadith, listBooks } from '@/features/hadith/data';

import { activeDuasResourceId } from './active-resource';
import { getQuranicDuaText, listQuranicDuas } from './content-repository';
import type { DuaCategory, DuaCategoryItem } from './model';
import { listSourcedInGroup, listSourcedInMasnunCategory, sourcedPreview } from './sourced-repository';
import { groupEntryItem, listDuaTopicItems } from './topics';

/**
 * Duas categories (ADR 0091). In this order: the Quranic duas (one category), each HadeethEnc dua group (its title as
 * received, with its whole hadith and excerpts), each Masnun category (ADR 0105, its sub-categories' duas), and each
 * hadith book of supplication (read from the hadith pack on the device). Hisn chapters (`sunnah_hisn`) are not listed
 * here (the Hisn chapter list reads them, ADR 0105 addendum); `sunnahhisn:<groupId>` opens one. A category with no items is
 * never listed, so no category is a dead end. A missing pack contributes nothing.
 */

export const QURAN_DUA_CATEGORY_ID = 'quran';
const HADEETHENC_PREFIX = 'hadeethenc:';
const HISN_PREFIX = 'hisn:';
const HADITH_BOOK_PREFIX = 'hadithbook:';
const TOPIC_PREFIX = 'topic:';
const MASNUN_PREFIX = 'masnun:';
const SUNNAH_HISN_PREFIX = 'sunnahhisn:';
const COLLECTION_SLUG_PATTERN = /^[a-z0-9]+$/;

export type ParsedDuaCategoryId =
  | { kind: 'quran' }
  | { kind: 'hadeethenc'; groupId: number }
  | { kind: 'hisn'; topicId: string }
  | { kind: 'hadithbook'; collectionSlug: string; bookNumber: string }
  | { kind: 'topic'; topicId: string }
  | { kind: 'masnun'; groupId: number }
  | { kind: 'sunnahhisn'; groupId: number };

/** The route id of a Duas topic (ADR 0092 decision 10): `topic:<id>`. */
export function duaTopicCategoryId(topicId: string): string {
  return `${TOPIC_PREFIX}${topicId}`;
}

/** Reads a category id from the route. Returns null for an id no category can have. */
export function parseDuaCategoryId(id: string): ParsedDuaCategoryId | null {
  if (id === QURAN_DUA_CATEGORY_ID) {
    return { kind: 'quran' };
  }
  if (id.startsWith(TOPIC_PREFIX)) {
    const topicId = id.slice(TOPIC_PREFIX.length);
    return topicId.length > 0 ? { kind: 'topic', topicId } : null;
  }
  if (id.startsWith(HADEETHENC_PREFIX)) {
    const raw = id.slice(HADEETHENC_PREFIX.length);
    return /^\d+$/.test(raw) ? { kind: 'hadeethenc', groupId: Number(raw) } : null;
  }
  if (id.startsWith(MASNUN_PREFIX)) {
    const raw = id.slice(MASNUN_PREFIX.length);
    return /^\d+$/.test(raw) ? { kind: 'masnun', groupId: Number(raw) } : null;
  }
  if (id.startsWith(SUNNAH_HISN_PREFIX)) {
    const raw = id.slice(SUNNAH_HISN_PREFIX.length);
    return /^\d+$/.test(raw) ? { kind: 'sunnahhisn', groupId: Number(raw) } : null;
  }
  if (id.startsWith(HISN_PREFIX)) {
    const topicId = id.slice(HISN_PREFIX.length);
    return topicId.length > 0 ? { kind: 'hisn', topicId } : null;
  }
  if (id.startsWith(HADITH_BOOK_PREFIX)) {
    const rest = id.slice(HADITH_BOOK_PREFIX.length);
    const separator = rest.indexOf(':');
    if (separator === -1) {
      return null;
    }
    const collectionSlug = rest.slice(0, separator);
    const bookNumber = rest.slice(separator + 1);
    return COLLECTION_SLUG_PATTERN.test(collectionSlug) && bookNumber.length > 0
      ? { kind: 'hadithbook', collectionSlug, bookNumber }
      : null;
  }
  return null;
}

/** The route id of a hadith book category (ADR 0091 part 4): `hadithbook:<slug>:<bookNumber>`. */
export function hadithBookCategoryId(collectionSlug: string, bookNumber: string): string {
  return `${HADITH_BOOK_PREFIX}${collectionSlug}:${bookNumber}`;
}

/** Formats a Quran passage for a card. The screen passes the locale's label; without one a card shows no reference. */
export type QuranReferenceFormatter = (ref: QuranPreviewRef) => string | null;

const noQuranReference: QuranReferenceFormatter = () => null;

type HadeethencGroupCount = { id: number; title: string; count: number };

/**
 * The HadeethEnc groups (origin NULL) that hold at least one whole hadith or excerpt, in group position order. An
 * excerpt counts only with its HadeethEnc origin and its own `dua_hadith` row (ADR 0105).
 */
function listHadeethencGroupCounts(db: SqlExecutor): HadeethencGroupCount[] {
  const resourceId = activeDuasResourceId(db);
  if (resourceId === -1) {
    return [];
  }

  return db.all<HadeethencGroupCount>(
    `SELECT g.id AS id, g.title AS title, COUNT(i.id) AS count
     FROM dua_groups g
     JOIN dua_items i ON i.resource_id = g.resource_id AND i.group_id = g.id AND i.kind IN ('hadith', 'sourced')
     JOIN dua_hadith h ON h.resource_id = i.resource_id AND h.item_id = i.id
     LEFT JOIN dua_sourced_texts s ON s.resource_id = i.resource_id AND s.item_id = i.id
     WHERE g.resource_id = ? AND g.origin IS NULL
       AND (i.kind = 'hadith' OR (i.kind = 'sourced' AND s.origin = 'hadeethenc'))
     GROUP BY g.id, g.title, g.position
     HAVING COUNT(i.id) > 0
     ORDER BY g.position`,
    [resourceId],
  );
}

type MasnunGroupCount = { id: number; title: string; count: number };

/**
 * The Masnun categories (top-level `masnun` groups) that hold at least one sourced dua in their sub-categories, in
 * position order. The count is the sourced duas of the sub-categories; a sub-category item with no sub-category is not
 * counted here (ADR 0105 addendum: reported, not shown).
 */
function listMasnunGroupCounts(db: SqlExecutor): MasnunGroupCount[] {
  const resourceId = activeDuasResourceId(db);
  if (resourceId === -1) {
    return [];
  }

  return db.all<MasnunGroupCount>(
    `SELECT g.id AS id, g.title AS title, COUNT(i.id) AS count
     FROM dua_groups g
     JOIN dua_groups sub ON sub.resource_id = g.resource_id AND sub.parent_id = g.id
     JOIN dua_items i ON i.resource_id = sub.resource_id AND i.group_id = sub.id AND i.kind IN ('sourced', 'quran')
     WHERE g.resource_id = ? AND g.origin = 'masnun' AND g.parent_id IS NULL
     GROUP BY g.id, g.title, g.position
     HAVING COUNT(i.id) > 0
     ORDER BY g.position`,
    [resourceId],
  );
}

type HadithBookRow = { collectionSlug: string; bookNumber: string };

/** The hadith book of a collection by its book number, or undefined when the pack or the book is missing. */
function findHadithBook(db: SqlExecutor, collectionSlug: string, bookNumber: string) {
  return listBooks(db, collectionSlug).find((book) => book.bookNumber === bookNumber);
}

/**
 * The hadith books of supplication (content plan, decision 18), in `dua_collection_books` position order. A book is
 * listed only when its collection pack is installed and the book holds at least one hadith. Its name is the Arabic
 * title (null when empty: the UI falls back to «كتاب {n}»); its count is the book's hadith count. Nothing is copied into
 * the duas pack.
 */
function listHadithBookCategories(db: SqlExecutor): DuaCategory[] {
  const resourceId = activeDuasResourceId(db);
  if (resourceId === -1) {
    return [];
  }

  const rows = db.all<HadithBookRow>(
    `SELECT collection_slug AS collectionSlug, book_number AS bookNumber
     FROM dua_collection_books
     WHERE resource_id = ?
     ORDER BY position, id`,
    [resourceId],
  );

  const categories: DuaCategory[] = [];
  for (const row of rows) {
    const book = findHadithBook(db, row.collectionSlug, row.bookNumber);
    const collection = getCollection(db, row.collectionSlug);
    if (book === undefined || collection === undefined || book.hadithCount < 1) {
      continue;
    }
    // The name is the collection's (Sahih al-Bukhari, Sunan an-Nasa'i…), so two books of one collection never repeat a
    // name. The same names the hadith feature shows (its collection titles from the hadith pack).
    categories.push({
      id: hadithBookCategoryId(row.collectionSlug, row.bookNumber),
      kind: 'hadithbook',
      titleKey: null,
      title: collection.titleAr === null || collection.titleAr.trim() === '' ? null : collection.titleAr,
      titleEn: collection.titleEn,
      count: book.hadithCount,
      sourceKind: 'hadith',
      bookNumber: row.bookNumber,
    });
  }
  return categories;
}

/**
 * The whole hadith and the excerpts of one HadeethEnc group, in one position order. An excerpt is a `sourced` item with
 * the HadeethEnc origin and its own `dua_hadith` row.
 */
function listHadeethencGroupItems(db: SqlExecutor, groupId: number): DuaCategoryItem[] {
  const resourceId = activeDuasResourceId(db);
  if (resourceId === -1) {
    return [];
  }

  const rows = db.all<{ id: number; duaKey: string; kind: 'hadith' | 'sourced'; title: string; textAr: string | null }>(
    `SELECT i.id AS id, i.dua_key AS duaKey, i.kind AS kind, h.title AS title, s.text_ar AS textAr
     FROM dua_items i
     JOIN dua_hadith h ON h.resource_id = i.resource_id AND h.item_id = i.id
     LEFT JOIN dua_sourced_texts s ON s.resource_id = i.resource_id AND s.item_id = i.id
     WHERE i.resource_id = ? AND i.group_id = ?
       AND (i.kind = 'hadith' OR (i.kind = 'sourced' AND s.origin = 'hadeethenc'))
     ORDER BY i.position`,
    [resourceId, groupId],
  );

  return rows.map((row) =>
    row.kind === 'hadith'
      ? { kind: 'hadith', duaKey: row.duaKey, preview: row.title }
      : {
          kind: 'sourced',
          duaKey: row.duaKey,
          origin: 'hadeethenc',
          preview: sourcedPreview(db, { resourceId, itemId: row.id, textAr: row.textAr ?? '' }),
        },
  );
}

/** The entries of one Hisn chapter (a `sunnah_hisn` group), in position order. */
function listSunnahHisnChapterItems(db: SqlExecutor, groupId: number, quranReference: QuranReferenceFormatter): DuaCategoryItem[] {
  return listSourcedInGroup(db, groupId).map((entry) => groupEntryItem(db, entry, quranReference));
}

/** Every non-empty Duas category, in display order: Quran, HadeethEnc groups, hadith books, then Hisn topics. */
export function listDuaCategories(db: SqlExecutor): DuaCategory[] {
  const categories: DuaCategory[] = [];

  const quranCount = listQuranicDuas(db).length;
  if (quranCount > 0) {
    categories.push({
      id: QURAN_DUA_CATEGORY_ID,
      kind: 'quran',
      titleKey: 'duas.categories.quran',
      title: null,
      count: quranCount,
      sourceKind: 'duas',
    });
  }

  for (const group of listHadeethencGroupCounts(db)) {
    categories.push({
      id: `${HADEETHENC_PREFIX}${group.id}`,
      kind: 'hadeethenc',
      titleKey: null,
      title: group.title,
      count: group.count,
      sourceKind: 'duas',
    });
  }

  for (const group of listMasnunGroupCounts(db)) {
    categories.push({
      id: `${MASNUN_PREFIX}${group.id}`,
      kind: 'masnun',
      titleKey: null,
      title: group.title,
      count: group.count,
      sourceKind: 'duas',
    });
  }

  categories.push(...listHadithBookCategories(db));

  return categories;
}

/**
 * The cards of one category, in the category's order. An unknown or empty category returns []. A Quranic card carries
 * its verse text and reference; a Hisn card carries the recited preview and references.
 */
export function listDuaCategoryItems(
  db: SqlExecutor,
  categoryId: string,
  quranReference: QuranReferenceFormatter = noQuranReference,
): DuaCategoryItem[] {
  const parsed = parseDuaCategoryId(categoryId);
  if (parsed === null) {
    return [];
  }

  switch (parsed.kind) {
    case 'quran':
      return listQuranicDuas(db).map((dua) => ({
        kind: 'quran',
        duaKey: dua.duaKey,
        text: getQuranicDuaText(db, dua),
        quranReference: quranReference({
          surah: dua.surah,
          verseFrom: dua.verseFrom,
          verseTo: dua.verseTo ?? dua.verseFrom,
        }),
      }));

    case 'hadeethenc':
      return listHadeethencGroupItems(db, parsed.groupId);

    case 'masnun':
      return listSourcedInMasnunCategory(db, parsed.groupId).map((entry) => groupEntryItem(db, entry, quranReference));

    case 'sunnahhisn':
      return listSunnahHisnChapterItems(db, parsed.groupId, quranReference);

    case 'hadithbook': {
      const book = findHadithBook(db, parsed.collectionSlug, parsed.bookNumber);
      if (book === undefined) {
        return [];
      }
      return listBookHadith(db, parsed.collectionSlug, book.id).map((hadith) => ({
        kind: 'hadith-entry',
        slug: parsed.collectionSlug,
        hadithNumber: hadith.hadithNumber,
        preview: hadith.textAr,
      }));
    }

    case 'topic':
      return listDuaTopicItems(db, parsed.topicId, quranReference);

    case 'hisn':
      return listHisnDuaEntries(db, parsed.topicId).map((entry) => ({
        kind: 'hisn',
        entryKey: entry.entryKey,
        chapterTitle: entry.chapterTitle,
        preview: entry.preview,
        quranRefs: entry.quranRefs,
        bookNumber: entry.bookNumber,
      }));
  }
}
