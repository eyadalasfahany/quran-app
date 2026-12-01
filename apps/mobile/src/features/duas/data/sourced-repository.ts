import type { SqlExecutor } from '@/core/db/sql-executor';
import type { AzkarSegment } from '@/features/azkar/data/model';
import { resolveQuranVerses } from '@/features/azkar/data/quran-segments';
import { getHadith } from '@/features/hadith/data';

import { activeDuasResourceId } from './active-resource';
import { readPropheticDetail } from './content-repository';
import type {
  GroupDuaEntry,
  PropheticDuaDetail,
  QuranSpanDuaSummary,
  QuranSpanRef,
  SourcedChapter,
  SourcedDuaDetail,
  SourcedDuaSummary,
  SourcedOrigin,
  SourcedSegment,
} from './model';

/**
 * Duas v2 sourced duas (ADR 0105): Masnun, Hisn chapters and HadeethEnc excerpts. Their text comes from
 * `dua_sourced_texts` and `dua_sourced_segments`; a Quran quote in them is read from `content.db` (ADR 0093) only.
 */

/** An old favourite key's new key: one hop only. The key itself when it has no alias. */
export function resolveDuaKey(db: SqlExecutor, key: string): string {
  const resourceId = activeDuasResourceId(db);
  if (resourceId === -1) {
    return key;
  }
  const row = db.get<{ newKey: string }>(
    `SELECT new_key AS newKey FROM dua_key_aliases WHERE resource_id = ? AND old_key = ? LIMIT 1`,
    [resourceId, key],
  );
  return row?.newKey ?? key;
}

/** The key and every old key that aliases it: one favourite across all of them (ADR 0105, decision 7). */
export function duaFavoriteKeys(db: SqlExecutor, duaKey: string): string[] {
  const resourceId = activeDuasResourceId(db);
  if (resourceId === -1) {
    return [duaKey];
  }
  const olds = db.all<{ oldKey: string }>(
    `SELECT old_key AS oldKey FROM dua_key_aliases WHERE resource_id = ? AND new_key = ?`,
    [resourceId, duaKey],
  );
  return [duaKey, ...olds.map((row) => row.oldKey).filter((key) => key !== duaKey)];
}

/** The segments of one sourced item in position order. Empty when the item quotes no Quran. */
function readSegments(db: SqlExecutor, resourceId: number, itemId: number): SourcedSegment[] {
  return db.all<SourcedSegment>(
    `SELECT
       position,
       kind,
       text_ar AS textAr,
       quran_surah AS quranSurah,
       quran_verse_from AS quranVerseFrom,
       quran_verse_to AS quranVerseTo,
       word_from AS wordFrom,
       word_to AS wordTo
     FROM dua_sourced_segments
     WHERE resource_id = ? AND item_id = ?
     ORDER BY position`,
    [resourceId, itemId],
  );
}

/**
 * The preview of a sourced item: its text blocks joined with one space, never a Quran quote. Without segments it is the
 * stored `text_ar`.
 */
export function sourcedPreview(db: SqlExecutor, item: { resourceId: number; itemId: number; textAr: string }): string {
  const blocks = db.all<{ textAr: string | null }>(
    `SELECT text_ar AS textAr FROM dua_sourced_segments
     WHERE resource_id = ? AND item_id = ? ORDER BY position`,
    [item.resourceId, item.itemId],
  );
  if (blocks.length === 0) {
    return item.textAr;
  }
  return blocks
    .filter((block) => block.textAr !== null)
    .map((block) => block.textAr)
    .join(' ');
}

type SourcedRow = {
  itemId: number;
  resourceId: number;
  duaKey: string;
  position: number;
  groupId: number | null;
  origin: SourcedOrigin;
  textAr: string;
  instructionAr: string | null;
  textEn: string | null;
  reference: string | null;
};

const SOURCED_SELECT = `
  SELECT
    i.id AS itemId,
    i.resource_id AS resourceId,
    i.dua_key AS duaKey,
    i.position,
    i.group_id AS groupId,
    s.origin,
    s.text_ar AS textAr,
    s.instruction_ar AS instructionAr,
    s.text_en AS textEn,
    s.reference
  FROM dua_items i
  JOIN dua_sourced_texts s ON s.resource_id = i.resource_id AND s.item_id = i.id
  WHERE i.resource_id = ? AND i.kind = 'sourced'
`;

/** A sourced dua by its key, without resolving an alias. Undefined when the pack has no such item. */
export function readSourcedRow(db: SqlExecutor, duaKey: string): SourcedRow | undefined {
  const resourceId = activeDuasResourceId(db);
  if (resourceId === -1) {
    return undefined;
  }
  return db.get<SourcedRow>(`${SOURCED_SELECT} AND i.dua_key = ? LIMIT 1`, [resourceId, duaKey]);
}

/** A sourced dua with its segments, following one alias hop first (ADR 0105, decision 7). Never throws on empty tables. */
export function getSourcedDua(db: SqlExecutor, duaKey: string): SourcedDuaDetail | undefined {
  const key = resolveDuaKey(db, duaKey);
  const row = readSourcedRow(db, key);
  if (row === undefined) {
    return readQuranSpanDetail(db, key);
  }
  const hasFullHadith =
    db.get<{ itemId: number }>(
      `SELECT item_id AS itemId FROM dua_hadith WHERE resource_id = ? AND item_id = ? LIMIT 1`,
      [row.resourceId, row.itemId],
    ) !== undefined;

  return {
    ...row,
    segments: readSegments(db, row.resourceId, row.itemId),
    hasFullHadith,
  };
}

/** The whole-hadith row of an excerpt (its own `dua_hadith` row, ADR 0105 decision 8). Undefined for any other item. */
export function getSourcedHadith(db: SqlExecutor, duaKey: string): PropheticDuaDetail | undefined {
  const key = resolveDuaKey(db, duaKey);
  return readPropheticDetail(db, key, 'sourced');
}

/**
 * The first hadith reference of a sourced dua, shipped `reviewed` only (the pack carries no other), when the hadith
 * pack has that hadith. Undefined otherwise. The app never derives a ref itself (ADR 0105 decision 9).
 */
export function getSourcedHadithRef(db: SqlExecutor, duaKey: string): { slug: string; hadithNumber: string } | undefined {
  const resourceId = activeDuasResourceId(db);
  if (resourceId === -1) {
    return undefined;
  }
  const key = resolveDuaKey(db, duaKey);
  const ref = db.get<{ slug: string; hadithNumber: string }>(
    `SELECT r.collection_slug AS slug, r.hadith_number AS hadithNumber
     FROM dua_collection_refs r
     JOIN dua_items i ON i.resource_id = r.resource_id AND i.id = r.item_id
     WHERE r.resource_id = ? AND i.dua_key = ? AND i.kind = 'sourced'
     ORDER BY r.id LIMIT 1`,
    [resourceId, key],
  );
  if (ref === undefined) {
    return undefined;
  }
  return getHadith(db, ref.slug, ref.hadithNumber) === undefined ? undefined : ref;
}

/**
 * A Quran span that a Masnun or Hisn group holds (ADR 0105 addendum): a `quran` item with a group. Its detail is the
 * sourced detail with one Quran segment, so the span renders as a Quran span and never as stored text.
 */
function readQuranSpanDetail(db: SqlExecutor, duaKey: string): SourcedDuaDetail | undefined {
  const resourceId = activeDuasResourceId(db);
  if (resourceId === -1) {
    return undefined;
  }
  const row = db.get<QuranSpanRow>(`${GROUP_SPAN_SELECT} AND i.dua_key = ? LIMIT 1`, [resourceId, duaKey]);
  if (row === undefined) {
    return undefined;
  }
  return {
    itemId: row.itemId,
    resourceId,
    duaKey: row.duaKey,
    position: row.position,
    groupId: row.groupId,
    origin: row.origin,
    textAr: '',
    instructionAr: null,
    textEn: null,
    reference: null,
    segments: [
      {
        position: 1,
        kind: 'quran',
        textAr: null,
        quranSurah: row.surah,
        quranVerseFrom: row.verseFrom,
        quranVerseTo: row.verseTo,
        wordFrom: row.wordFrom,
        wordTo: row.wordTo,
      },
    ],
    hasFullHadith: false,
  };
}

type QuranSpanRow = {
  itemId: number;
  duaKey: string;
  position: number;
  groupId: number;
  groupPosition: number;
  origin: SourcedOrigin;
  surah: number;
  verseFrom: number;
  verseTo: number | null;
  wordFrom: number | null;
  wordTo: number | null;
};

/** The Quran spans of Masnun and Hisn groups. The `AND …` clause narrows them, as `SOURCED_SELECT` does. */
const GROUP_SPAN_SELECT = `
  SELECT
    i.id AS itemId,
    i.dua_key AS duaKey,
    i.position,
    i.group_id AS groupId,
    g.position AS groupPosition,
    g.origin AS origin,
    sp.surah,
    sp.verse_from AS verseFrom,
    sp.verse_to AS verseTo,
    sp.word_from AS wordFrom,
    sp.word_to AS wordTo
  FROM dua_items i
  JOIN dua_quran_spans sp ON sp.resource_id = i.resource_id AND sp.item_id = i.id
  JOIN dua_groups g ON g.resource_id = i.resource_id AND g.id = i.group_id
  WHERE i.resource_id = ? AND i.kind = 'quran' AND i.group_id IS NOT NULL
    AND g.origin IN ('masnun', 'sunnah_hisn')
`;

/** The sourced rows of groups, with the group's position (for the merge in `mergeGroupEntries`). */
function groupSourcedRows(db: SqlExecutor, resourceId: number, where: string, params: number[]): (SourcedRow & { groupPosition: number })[] {
  return db.all<SourcedRow & { groupPosition: number }>(
    `SELECT
       i.id AS itemId,
       i.resource_id AS resourceId,
       i.dua_key AS duaKey,
       i.position,
       i.group_id AS groupId,
       s.origin,
       s.text_ar AS textAr,
       s.instruction_ar AS instructionAr,
       s.text_en AS textEn,
       s.reference,
       g.position AS groupPosition
     FROM dua_items i
     JOIN dua_sourced_texts s ON s.resource_id = i.resource_id AND s.item_id = i.id
     JOIN dua_groups g ON g.resource_id = i.resource_id AND g.id = i.group_id
     WHERE i.resource_id = ? AND i.kind = 'sourced' ${where}
     ORDER BY g.position, i.position`,
    [resourceId, ...params],
  );
}

/** One group's entries, sourced duas and Quran spans, in group position then item position (ADR 0105 addendum). */
function mergeGroupEntries(
  db: SqlExecutor,
  sourced: (SourcedRow & { groupPosition: number })[],
  spans: QuranSpanRow[],
): GroupDuaEntry[] {
  const sourcedEntries = sourced.map((row) => ({ order: [row.groupPosition, row.position], entry: summaryOf(db, row) as GroupDuaEntry }));
  const spanEntries = spans.map((row) => ({
    order: [row.groupPosition, row.position],
    entry: { duaKey: row.duaKey, position: row.position, groupId: row.groupId, quranSpan: spanOf(row) } as QuranSpanDuaSummary,
  }));
  return [...sourcedEntries, ...spanEntries]
    .sort((a, b) => a.order[0]! - b.order[0]! || a.order[1]! - b.order[1]!)
    .map((item) => item.entry);
}

function spanOf(row: QuranSpanRow): QuranSpanDuaSummary['quranSpan'] {
  return { surah: row.surah, verseFrom: row.verseFrom, verseTo: row.verseTo, wordFrom: row.wordFrom, wordTo: row.wordTo };
}

function groupSpanRows(db: SqlExecutor, resourceId: number, where: string, params: number[]): QuranSpanRow[] {
  return db.all<QuranSpanRow>(`${GROUP_SPAN_SELECT} ${where} ORDER BY g.position, i.position`, [resourceId, ...params]);
}

/**
 * A Quran span a Masnun or Hisn group holds, with its group's origin and id (ADR 0105 addendum). Undefined for any other key.
 * A favourite of such a span is a Quran card that opens the sourced detail.
 */
export function readGroupSpan(db: SqlExecutor, duaKey: string): { span: QuranSpanRef; origin: SourcedOrigin; groupId: number } | undefined {
  const resourceId = activeDuasResourceId(db);
  if (resourceId === -1) {
    return undefined;
  }
  const row = db.get<QuranSpanRow>(`${GROUP_SPAN_SELECT} AND i.dua_key = ? LIMIT 1`, [resourceId, duaKey]);
  return row === undefined ? undefined : { span: spanOf(row), origin: row.origin, groupId: row.groupId };
}

/**
 * The entry of one `dua` topic link (ADR 0105 addendum): a sourced dua, or a Quran span a Masnun or Hisn group holds.
 * Undefined when the key is in neither (the link then counts for nothing).
 */
export function readDuaLinkEntry(db: SqlExecutor, duaKey: string): GroupDuaEntry | undefined {
  const resourceId = activeDuasResourceId(db);
  if (resourceId === -1) {
    return undefined;
  }
  const row = readSourcedRow(db, duaKey);
  if (row !== undefined) {
    return summaryOf(db, row);
  }
  const span = db.get<QuranSpanRow>(`${GROUP_SPAN_SELECT} AND i.dua_key = ? LIMIT 1`, [resourceId, duaKey]);
  return span === undefined ? undefined : { duaKey: span.duaKey, position: span.position, groupId: span.groupId, quranSpan: spanOf(span) };
}

/** `?, ?, …` for an IN list of `count` values. */
function inList(count: number): string {
  return Array.from({ length: count }, () => '?').join(', ');
}

/**
 * The dua keys (of `keys`) that resolve to a sourced dua or a group Quran span, in one query each (no previews, so it is
 * cheap for counting; ADR 0092 topic counts). Same rules as `readDuaLinkEntry`, without its per-key reads.
 */
export function existingDuaLinkKeys(db: SqlExecutor, resourceId: number, keys: readonly string[]): Set<string> {
  const found = new Set<string>();
  if (keys.length === 0 || resourceId === -1) {
    return found;
  }
  const where = `AND i.dua_key IN (${inList(keys.length)})`;
  const sourced = db.all<{ duaKey: string }>(
    `SELECT i.dua_key AS duaKey FROM dua_items i
     JOIN dua_sourced_texts s ON s.resource_id = i.resource_id AND s.item_id = i.id
     WHERE i.resource_id = ? AND i.kind = 'sourced' ${where}`,
    [resourceId, ...keys],
  );
  const spans = db.all<{ duaKey: string }>(`${GROUP_SPAN_SELECT} ${where}`, [resourceId, ...keys]);
  for (const row of [...sourced, ...spans]) {
    found.add(row.duaKey);
  }
  return found;
}

/**
 * The entries of many dua keys, each keyed by its dua key, in one query per kind plus one for the previews (ADR 0105
 * addendum). Same rules as `readDuaLinkEntry`: a sourced dua wins over a span with the same key. A key in neither is absent.
 */
export function readDuaLinkEntries(db: SqlExecutor, resourceId: number, keys: readonly string[]): Map<string, GroupDuaEntry> {
  const entries = new Map<string, GroupDuaEntry>();
  if (keys.length === 0 || resourceId === -1) {
    return entries;
  }
  const where = `AND i.dua_key IN (${inList(keys.length)})`;
  const sourced = db.all<SourcedRow>(`${SOURCED_SELECT} ${where}`, [resourceId, ...keys]);
  const spans = db.all<QuranSpanRow>(`${GROUP_SPAN_SELECT} ${where}`, [resourceId, ...keys]);

  const blocks = new Map<number, string[]>();
  if (sourced.length > 0) {
    const itemIds = sourced.map((row) => row.itemId);
    const segmentRows = db.all<{ itemId: number; textAr: string | null }>(
      `SELECT item_id AS itemId, text_ar AS textAr FROM dua_sourced_segments
       WHERE resource_id = ? AND item_id IN (${inList(itemIds.length)}) ORDER BY item_id, position`,
      [resourceId, ...itemIds],
    );
    for (const row of segmentRows) {
      const list = blocks.get(row.itemId) ?? [];
      if (row.textAr !== null) {
        list.push(row.textAr);
      }
      blocks.set(row.itemId, list);
    }
  }

  for (const row of sourced) {
    if (entries.has(row.duaKey)) {
      continue;
    }
    // Same rule as `sourcedPreview`: no segment rows means the stored text; otherwise the text blocks joined by one space.
    const preview = blocks.has(row.itemId) ? (blocks.get(row.itemId) ?? []).join(' ') : row.textAr;
    entries.set(row.duaKey, {
      duaKey: row.duaKey,
      position: row.position,
      groupId: row.groupId,
      origin: row.origin,
      preview,
    } as SourcedDuaSummary);
  }
  for (const row of spans) {
    if (!entries.has(row.duaKey)) {
      entries.set(row.duaKey, { duaKey: row.duaKey, position: row.position, groupId: row.groupId, quranSpan: spanOf(row) });
    }
  }
  return entries;
}

/**
 * The entries of one group in position order: its sourced duas and its Quran spans (ADR 0105 addendum). Used for a
 * HadeethEnc group, a Masnun sub-category and a Hisn chapter.
 */
export function listSourcedInGroup(db: SqlExecutor, groupId: number): GroupDuaEntry[] {
  const resourceId = activeDuasResourceId(db);
  if (resourceId === -1) {
    return [];
  }
  return mergeGroupEntries(
    db,
    groupSourcedRows(db, resourceId, 'AND i.group_id = ?', [groupId]),
    groupSpanRows(db, resourceId, 'AND i.group_id = ?', [groupId]),
  );
}

/**
 * The entries of a Masnun category: the items of its sub-categories, in sub-category position order, then item position.
 * No headings (ADR 0105 decision 2).
 */
export function listSourcedInMasnunCategory(db: SqlExecutor, categoryGroupId: number): GroupDuaEntry[] {
  const resourceId = activeDuasResourceId(db);
  if (resourceId === -1) {
    return [];
  }
  const where = "AND g.origin = 'masnun' AND g.parent_id = ?";
  return mergeGroupEntries(
    db,
    groupSourcedRows(db, resourceId, where, [categoryGroupId]),
    groupSpanRows(db, resourceId, where, [categoryGroupId]),
  );
}

/** The title of a dua's own group (a Hisn chapter, a Masnun sub-category or a HadeethEnc group), or null when it has none. */
export function getDuaGroupTitle(db: SqlExecutor, groupId: number | null): string | null {
  const resourceId = activeDuasResourceId(db);
  if (groupId === null || resourceId === -1) {
    return null;
  }
  const row = db.get<{ title: string | null }>(`SELECT title FROM dua_groups WHERE resource_id = ? AND id = ?`, [resourceId, groupId]);
  return row?.title === null || row?.title === undefined || row.title.trim() === '' ? null : row.title;
}

/**
 * The Hisn chapters (ADR 0105 addendum): top-level `sunnah_hisn` groups in position order, with their sourced-dua count.
 * A chapter with no dua is not listed.
 */
export function listSunnahHisnChapters(db: SqlExecutor): SourcedChapter[] {
  const resourceId = activeDuasResourceId(db);
  if (resourceId === -1) {
    return [];
  }
  return db.all<SourcedChapter>(
    `SELECT g.id AS id, g.title AS title, g.position AS position, COUNT(i.id) AS count
     FROM dua_groups g
     JOIN dua_items i ON i.resource_id = g.resource_id AND i.group_id = g.id AND i.kind = 'sourced'
     WHERE g.resource_id = ? AND g.origin = 'sunnah_hisn' AND g.parent_id IS NULL
     GROUP BY g.id, g.title, g.position
     HAVING COUNT(i.id) > 0
     ORDER BY g.position, g.id`,
    [resourceId],
  );
}

function summaryOf(db: SqlExecutor, row: SourcedRow): SourcedDuaSummary {
  return {
    duaKey: row.duaKey,
    position: row.position,
    groupId: row.groupId,
    origin: row.origin,
    preview: sourcedPreview(db, { resourceId: row.resourceId, itemId: row.itemId, textAr: row.textAr }),
  };
}

/**
 * The segments as the azkar reader's segments (for `DhikrText` and the share text). Quran segments carry no text. A text
 * segment is trimmed for display (its source carries the newlines and spaces between quotes), and an empty one is
 * dropped. Positions are kept, so `quranSegmentKey` still matches. The stored text is never changed.
 */
export function toAzkarSegments(itemId: number, resourceId: number, segments: readonly SourcedSegment[]): AzkarSegment[] {
  return segments
    .filter((segment) => segment.kind !== 'text' || (segment.textAr ?? '').trim() !== '')
    .map((segment) => ({
      resourceId,
      itemId,
      position: segment.position,
      kind: segment.kind,
      textAr: segment.kind === 'text' ? (segment.textAr ?? '').trim() : segment.textAr,
      quranSurah: segment.quranSurah,
      quranVerseFrom: segment.quranVerseFrom,
      quranVerseTo: segment.quranVerseTo,
      wordFrom: segment.wordFrom,
      wordTo: segment.wordTo,
      textSearch: null,
    }));
}

/**
 * The verse texts of a sourced item's Quran quotes, keyed like `DhikrText` expects (`quranSegmentKey`). Uses the azkar
 * resolver; nothing is copied. A quote that does not resolve maps to [] (never the source's own spelling).
 */
export function resolveSourcedQuranVerses(
  db: SqlExecutor,
  itemId: number,
  resourceId: number,
  segments: readonly SourcedSegment[],
): ReadonlyMap<string, readonly string[]> {
  const quranSegments = toAzkarSegments(itemId, resourceId, segments.filter((segment) => segment.kind === 'quran'));
  return resolveQuranVerses(db, [{ segments: quranSegments }]);
}
