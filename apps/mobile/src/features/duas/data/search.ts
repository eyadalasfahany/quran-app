import type { SqlExecutor } from '@/core/db/sql-executor';
import { normalizeForSearch } from '@/core/text/normalizeForSearch';
import {
  categoryMatchRange,
  escapeLike,
  mapMatchToOriginal,
  matchesCategoryLabel,
  snippetAround,
  type MatchRange,
} from '@/features/azkar/data';
import { getChapter } from '@/features/reader/data/chapters';

import { activeDuasResourceId } from './active-resource';
import { duaTopicCategoryId, listDuaCategories, QURAN_DUA_CATEGORY_ID } from './categories';
import { listQuranicDuas } from './content-repository';
import { sourcedPreview } from './sourced-repository';
import type { DuaCategory, SourcedOrigin } from './model';
import { listDuaTopics } from './topics';

/**
 * Duas search (screens/, #DuasSearch). It finds three things for one query, all normalised as Azkar search is:
 * - categories whose name matches (listed first): the topics, then the category list (not Masnun categories);
 * - Quranic duas by their surah name only, never by verse text (ADR 0091);
 * - HadeethEnc duas whose text matches (`dua_hadith.text_search`);
 * - Duas v2 sourced duas whose Arabic text matches (`dua_sourced_texts.text_search`) or whose English text matches
 *   (`text_en`, case-insensitive): Masnun, Hisn chapters, then excerpts. Azkar's own Hisn text is not searched here.
 */

export const DUAS_SEARCH_LIMIT = 50;

/** Hadith rows read before hits are grouped. A cap keeps a very common query bounded. */
const MAX_HADITH_ROWS = 500;

export type DuaSearchCategory = {
  category: DuaCategory;
  /** The category's name as shown (the caller's translation). */
  label: string;
  highlight: MatchRange | null;
};

export type DuaSearchHit =
  | {
      kind: 'quran';
      key: string;
      duaKey: string;
      categoryId: string;
      surah: number;
      verseFrom: number;
      verseTo: number;
    }
  | {
      kind: 'hadith';
      key: string;
      duaKey: string;
      categoryId: string | null;
      /** The HadeethEnc text, cut to a window around the match when it is long. Never altered. */
      preview: string;
      highlight: MatchRange | null;
    }
  | {
      /** A Duas v2 sourced dua (ADR 0105). `preview` is its text blocks, never a Quran quote. */
      kind: 'sourced';
      key: string;
      duaKey: string;
      categoryId: string | null;
      preview: string;
      highlight: MatchRange | null;
    };

export type DuaSearchResult = {
  categories: DuaSearchCategory[];
  duas: DuaSearchHit[];
};

/**
 * Categories whose name matches, then the duas that match: Quranic (by surah name), HadeethEnc and Duas v2 (by text).
 * An empty query returns nothing. A missing pack contributes nothing.
 */
export function searchDuas(
  db: SqlExecutor,
  rawQuery: string,
  labelOf: (category: DuaCategory) => string,
  limit = DUAS_SEARCH_LIMIT,
): DuaSearchResult {
  const query = normalizeForSearch(rawQuery);
  if (query.length === 0) {
    return { categories: [], duas: [] };
  }

  const categories: DuaSearchCategory[] = [];
  // Masnun categories are not matched by name: their duas sit in topics, which are matched (ADR 0105).
  const named = listDuaCategories(db).filter((category) => category.kind !== 'masnun');
  for (const category of [...named, ...topicCategories(db)]) {
    const label = labelOf(category);
    if (matchesCategoryLabel(rawQuery, label)) {
      categories.push({ category, label, highlight: categoryMatchRange(label, rawQuery) });
    }
  }

  const duas: DuaSearchHit[] = [
    ...quranHits(db, rawQuery),
    ...hadithHits(db, query),
    ...sourcedHits(db, query, rawQuery.trim().toLowerCase()),
  ].slice(0, limit);

  return { categories, duas };
}

/** Quranic duas whose surah's Arabic or transliterated name matches. The reference is formatted by the caller. */
function quranHits(db: SqlExecutor, rawQuery: string): DuaSearchHit[] {
  const hits: DuaSearchHit[] = [];
  for (const dua of listQuranicDuas(db)) {
    const chapter = getChapter(db, dua.surah);
    if (chapter === undefined) {
      continue;
    }
    if (!matchesCategoryLabel(rawQuery, chapter.nameArabic) && !matchesCategoryLabel(rawQuery, chapter.nameSimple)) {
      continue;
    }
    hits.push({
      kind: 'quran',
      key: `quran:${dua.duaKey}`,
      duaKey: dua.duaKey,
      categoryId: QURAN_DUA_CATEGORY_ID,
      surah: dua.surah,
      verseFrom: dua.verseFrom,
      verseTo: dua.verseTo ?? dua.verseFrom,
    });
  }
  return hits;
}

/** HadeethEnc duas whose normalised text contains the query, in group then item order. */
function hadithHits(db: SqlExecutor, query: string): DuaSearchHit[] {
  const resourceId = activeDuasResourceId(db);
  if (resourceId === -1) {
    return [];
  }

  const rows = db.all<{ duaKey: string; groupId: number | null; hadeeth: string; textSearch: string }>(
    `SELECT
       i.dua_key AS duaKey,
       i.group_id AS groupId,
       h.hadeeth AS hadeeth,
       h.text_search AS textSearch
     FROM dua_items i
     JOIN dua_hadith h ON h.resource_id = i.resource_id AND h.item_id = i.id
     LEFT JOIN dua_groups g ON g.resource_id = i.resource_id AND g.id = i.group_id
     WHERE i.resource_id = ? AND i.kind = 'hadith' AND h.text_search LIKE ? ESCAPE '\\'
     ORDER BY CASE WHEN g.position IS NULL THEN 1 ELSE 0 END, g.position, i.position
     LIMIT ?`,
    [resourceId, `%${escapeLike(query)}%`, MAX_HADITH_ROWS],
  );

  return rows.map((row) => {
    const window = snippetAround(row.hadeeth, mapMatchToOriginal(row.hadeeth, row.textSearch, query));
    return {
      kind: 'hadith',
      key: `hadith:${row.duaKey}`,
      duaKey: row.duaKey,
      categoryId: row.groupId === null ? null : `hadeethenc:${row.groupId}`,
      preview: window.text,
      highlight: window.highlight,
    };
  });
}

/** The Duas home topic tiles as categories (ADR 0092 decision 10). Their name is the Azkar topic's, read through `titleKey`. */
function topicCategories(db: SqlExecutor): DuaCategory[] {
  return listDuaTopics(db).map((topic) => ({
    id: duaTopicCategoryId(topic.id),
    kind: 'topic',
    titleKey: `azkar.categories.${topic.id}`,
    title: null,
    count: topic.count,
    sourceKind: 'azkar',
  }));
}

const SOURCED_HIT_ORDER = `CASE s.origin WHEN 'masnun' THEN 0 WHEN 'sunnah_hisn' THEN 1 ELSE 2 END`;

/**
 * Duas v2 sourced duas whose normalised Arabic text, or lower-cased English text, contains the query: Masnun, then Hisn,
 * then excerpts, in position order. The category is the sub-category's parent for Masnun, the group for the others, null
 * without a group. Preview and highlight come from the Arabic text blocks; an English-only match shows its English text
 * (a Quran quote is never searched or shown).
 */
function sourcedHits(db: SqlExecutor, query: string, englishQuery: string): DuaSearchHit[] {
  const resourceId = activeDuasResourceId(db);
  if (resourceId === -1) {
    return [];
  }

  const rows = db.all<{
    itemId: number;
    duaKey: string;
    origin: SourcedOrigin;
    groupId: number | null;
    parentId: number | null;
    textAr: string;
    textEn: string | null;
  }>(
    `SELECT
       i.id AS itemId,
       i.dua_key AS duaKey,
       s.origin AS origin,
       i.group_id AS groupId,
       g.parent_id AS parentId,
       s.text_ar AS textAr,
       s.text_en AS textEn
     FROM dua_items i
     JOIN dua_sourced_texts s ON s.resource_id = i.resource_id AND s.item_id = i.id
     LEFT JOIN dua_groups g ON g.resource_id = i.resource_id AND g.id = i.group_id
     WHERE i.resource_id = ? AND i.kind = 'sourced'
       AND (s.text_search LIKE ? ESCAPE '\\' OR LOWER(s.text_en) LIKE ? ESCAPE '\\')
     ORDER BY ${SOURCED_HIT_ORDER}, i.position
     LIMIT ?`,
    [resourceId, `%${escapeLike(query)}%`, `%${escapeLike(englishQuery)}%`, MAX_HADITH_ROWS],
  );

  return rows.map((row) => {
    const preview = sourcedPreview(db, { resourceId, itemId: row.itemId, textAr: row.textAr });
    const arabicRange = mapMatchToOriginal(preview, normalizeForSearch(preview), query);
    const english = row.textEn ?? '';
    const englishAt = english.toLowerCase().indexOf(englishQuery);
    const window =
      arabicRange === null && englishAt !== -1
        ? snippetAround(english, { start: englishAt, end: englishAt + englishQuery.length })
        : snippetAround(preview, arabicRange);
    return {
      kind: 'sourced',
      key: `sourced:${row.duaKey}`,
      duaKey: row.duaKey,
      categoryId: sourcedCategoryId(row),
      preview: window.text,
      highlight: window.highlight,
    };
  });
}

function sourcedCategoryId(row: { origin: SourcedOrigin; groupId: number | null; parentId: number | null }): string | null {
  if (row.origin === 'masnun') {
    return row.parentId === null ? null : `masnun:${row.parentId}`;
  }
  if (row.groupId === null || row.origin === 'hadith') {
    return null;
  }
  return row.origin === 'sunnah_hisn' ? `sunnahhisn:${row.groupId}` : `hadeethenc:${row.groupId}`;
}
