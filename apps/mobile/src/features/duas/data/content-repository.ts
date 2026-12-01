import type { SqlExecutor } from '@/core/db/sql-executor';
import { getQuranSegmentTexts, getQuranSegmentTextsBatch } from '@/features/azkar/data/content-repository';
import { getVerseRange, verseKeyToId, type VerseRecord } from '@/features/reader/data/verses';

import { activeDuasResourceId } from './active-resource';
import { parseDuaHints } from './hints';
import type {
  PropheticDuaDetail,
  PropheticDuaGroup,
  PropheticDuaSection,
  PropheticDuaSummary,
  QuranicDuaDetail,
  QuranicDuaSummary,
} from './model';

/**
 * Quran items of the Quranic category (ADR 0105 addendum): the `quran:` keys, and whole-Quran items with no group. A Quran
 * span that a Masnun or Hisn group holds (`masnun:*`, `sunnah-hisn:*`) is shown inside its group, not here.
 */
const QURAN_CATEGORY_FILTER = `(i.dua_key LIKE 'quran:%' OR i.group_id IS NULL)`;

const QURANIC_SELECT = `
  SELECT
    i.dua_key AS duaKey,
    i.position,
    s.surah,
    s.verse_from AS verseFrom,
    s.verse_to AS verseTo,
    s.word_from AS wordFrom,
    s.word_to AS wordTo
  FROM dua_items i
  JOIN dua_quran_spans s ON s.resource_id = i.resource_id AND s.item_id = i.id
  WHERE i.resource_id = ? AND i.kind = 'quran' AND ${QURAN_CATEGORY_FILTER}
`;

export function countQuranicDuas(db: SqlExecutor): number {
  const resourceId = activeDuasResourceId(db);

  if (resourceId === -1) {
    return 0;
  }

  const row = db.get<{ count: number }>(
    `SELECT COUNT(*) AS count FROM dua_items i WHERE i.resource_id = ? AND i.kind = 'quran' AND ${QURAN_CATEGORY_FILTER}`,
    [resourceId],
  );

  return row?.count ?? 0;
}

export function listQuranicDuas(db: SqlExecutor): QuranicDuaSummary[] {
  const resourceId = activeDuasResourceId(db);

  if (resourceId === -1) {
    return [];
  }

  return db.all<QuranicDuaSummary>(
    `${QURANIC_SELECT} ORDER BY s.surah, s.verse_from, i.position`,
    [resourceId],
  );
}

export function getQuranicDua(db: SqlExecutor, duaKey: string): QuranicDuaDetail | undefined {
  const resourceId = activeDuasResourceId(db);

  if (resourceId === -1) {
    return undefined;
  }

  const row = db.get<QuranicDuaSummary>(
    `${QURANIC_SELECT} AND i.dua_key = ? LIMIT 1`,
    [resourceId, duaKey],
  );

  if (row === undefined) {
    return undefined;
  }

  const total = countQuranicDuas(db);

  return { ...row, total };
}

/** Resolves a Quranic dua span to verse rows from `verses`. Returns [] when ids are missing. */
export function getQuranicDuaVerses(db: SqlExecutor, dua: Pick<QuranicDuaSummary, 'surah' | 'verseFrom' | 'verseTo'>): VerseRecord[] {
  const from = verseKeyToId(db, `${dua.surah}:${dua.verseFrom}`);
  const to = verseKeyToId(db, `${dua.surah}:${dua.verseTo ?? dua.verseFrom}`);

  if (from === undefined || to === undefined) {
    return [];
  }

  return getVerseRange(db, from, to);
}

/**
 * The text of a Quranic dua, one string per verse, exactly as stored. A span with a word range returns only that slice
 * (ADR 0093, `getQuranSegmentTexts`): never the whole verse in its place. Empty on any gap in the content pack.
 */
export function getQuranicDuaTexts(db: SqlExecutor, dua: Pick<QuranicDuaSummary, 'surah' | 'verseFrom' | 'verseTo' | 'wordFrom' | 'wordTo'>): string[] {
  return getQuranSegmentTexts(db, {
    kind: 'quran',
    quranSurah: dua.surah,
    quranVerseFrom: dua.verseFrom,
    quranVerseTo: dua.verseTo,
    wordFrom: dua.wordFrom,
    wordTo: dua.wordTo,
  });
}

/** The Quranic dua's text, its verse texts joined with one space. Empty when the pack has none of them. */
export function getQuranicDuaText(db: SqlExecutor, dua: Pick<QuranicDuaSummary, 'surah' | 'verseFrom' | 'verseTo' | 'wordFrom' | 'wordTo'>): string {
  return getQuranicDuaTexts(db, dua).join(' ');
}

/**
 * The texts of many Quranic duas or Quran spans, one joined text each, in input order. Reads the verses and words of all
 * of them in a few queries (`getQuranSegmentTextsBatch`), never per dua. Same text as `getQuranicDuaText` per dua.
 */
export function getQuranicDuaTextsBatch(
  db: SqlExecutor,
  duas: readonly Pick<QuranicDuaSummary, 'surah' | 'verseFrom' | 'verseTo' | 'wordFrom' | 'wordTo'>[],
): string[] {
  return getQuranSegmentTextsBatch(
    db,
    duas.map((dua) => ({
      kind: 'quran' as const,
      quranSurah: dua.surah,
      quranVerseFrom: dua.verseFrom,
      quranVerseTo: dua.verseTo,
      wordFrom: dua.wordFrom,
      wordTo: dua.wordTo,
    })),
  ).map((texts) => texts.join(' '));
}

/** The title of a HadeethEnc dua group as received, or null when the group or its title is missing. */
export function getPropheticGroupTitle(db: SqlExecutor, groupId: number): string | null {
  const resourceId = activeDuasResourceId(db);
  if (resourceId === -1) {
    return null;
  }
  const row = db.get<{ title: string | null }>(
    `SELECT title FROM dua_groups WHERE resource_id = ? AND id = ?`,
    [resourceId, groupId],
  );
  return row?.title ?? null;
}

/** Whole HadeethEnc hadith only (`kind = 'hadith'`). Duas v2 excerpts (`sourced`) are never counted or listed here. */
const PROPHETIC_SELECT = `
  SELECT
    i.dua_key AS duaKey,
    i.position,
    i.group_id AS groupId,
    h.title
  FROM dua_items i
  JOIN dua_hadith h ON h.resource_id = i.resource_id AND h.item_id = i.id
  WHERE i.resource_id = ? AND i.kind = 'hadith'
`;

export function countPropheticDuas(db: SqlExecutor): number {
  const resourceId = activeDuasResourceId(db);

  if (resourceId === -1) {
    return 0;
  }

  const row = db.get<{ count: number }>(
    `SELECT COUNT(*) AS count FROM dua_items WHERE resource_id = ? AND kind = 'hadith'`,
    [resourceId],
  );

  return row?.count ?? 0;
}

/** The prophetic duas of one HadeethEnc group, in position order: the items of its category (ADR 0091). */
export function listPropheticDuasInGroup(db: SqlExecutor, groupId: number): PropheticDuaSummary[] {
  const resourceId = activeDuasResourceId(db);

  if (resourceId === -1) {
    return [];
  }

  return db.all<PropheticDuaSummary>(`${PROPHETIC_SELECT} AND i.group_id = ? ORDER BY i.position`, [resourceId, groupId]);
}

export function listPropheticDuaSections(db: SqlExecutor): PropheticDuaSection[] {
  const resourceId = activeDuasResourceId(db);

  if (resourceId === -1) {
    return [];
  }

  const groups = db.all<PropheticDuaGroup>(
    `SELECT id, title, position FROM dua_groups WHERE resource_id = ? AND origin IS NULL ORDER BY position`,
    [resourceId],
  );

  if (groups.length === 0) {
    const items = db.all<PropheticDuaSummary>(
      `${PROPHETIC_SELECT} ORDER BY i.position`,
      [resourceId],
    );

    return items.length === 0 ? [] : [{ groupId: null, title: null, items }];
  }

  return groups.map((group) => ({
    groupId: group.id,
    title: group.title,
    items: db.all<PropheticDuaSummary>(
      `${PROPHETIC_SELECT} AND i.group_id = ? ORDER BY i.position`,
      [resourceId, group.id],
    ),
  }));
}

type PropheticDetailRow = PropheticDuaSummary & {
  hadeeth: string;
  attribution: string;
  grade: string | null;
  explanation: string | null;
  reference: string | null;
  hints: string | null;
  sourceUrl: string;
};

export function getPropheticDua(db: SqlExecutor, duaKey: string): PropheticDuaDetail | undefined {
  return readPropheticDetail(db, duaKey, 'hadith');
}

/**
 * The hadith row of one dua item of `kind` (`hadith` for a whole HadeethEnc hadith, `sourced` for an excerpt, ADR 0105).
 * An excerpt is the only one of its kind on its own, so its index and total are 1 and 1.
 */
export function readPropheticDetail(db: SqlExecutor, duaKey: string, kind: 'hadith' | 'sourced'): PropheticDuaDetail | undefined {
  const resourceId = activeDuasResourceId(db);

  if (resourceId === -1) {
    return undefined;
  }

  const row = db.get<PropheticDetailRow>(
    `SELECT
      i.dua_key AS duaKey,
      i.position,
      i.group_id AS groupId,
      h.title,
      h.hadeeth,
      h.attribution,
      h.grade,
      h.explanation,
      h.reference,
      h.hints,
      h.source_url AS sourceUrl
    FROM dua_items i
    JOIN dua_hadith h ON h.resource_id = i.resource_id AND h.item_id = i.id
    WHERE i.resource_id = ? AND i.dua_key = ? AND i.kind = ?
    LIMIT 1`,
    [resourceId, duaKey, kind],
  );

  if (row === undefined) {
    return undefined;
  }

  const total = kind === 'hadith' ? countPropheticDuas(db) : 1;
  const index =
    kind === 'hadith'
      ? (db.get<{ count: number }>(
          `SELECT COUNT(*) AS count FROM dua_items WHERE resource_id = ? AND kind = 'hadith' AND position <= ?`,
          [resourceId, row.position],
        )?.count ?? 0)
      : 1;
  const { hints, ...rest } = row;

  return { ...rest, hints: parseDuaHints(hints), index, total };
}

export function neighbourPropheticDuas(db: SqlExecutor, position: number): { previous: string | null; next: string | null } {
  const resourceId = activeDuasResourceId(db);

  if (resourceId === -1) {
    return { previous: null, next: null };
  }

  const previous = db.get<{ duaKey: string }>(
    `SELECT dua_key AS duaKey FROM dua_items
     WHERE resource_id = ? AND kind = 'hadith' AND position < ?
     ORDER BY position DESC LIMIT 1`,
    [resourceId, position],
  );
  const next = db.get<{ duaKey: string }>(
    `SELECT dua_key AS duaKey FROM dua_items
     WHERE resource_id = ? AND kind = 'hadith' AND position > ?
     ORDER BY position ASC LIMIT 1`,
    [resourceId, position],
  );

  return { previous: previous?.duaKey ?? null, next: next?.duaKey ?? null };
}

export function neighbourQuranicDuas(db: SqlExecutor, position: number): { previous: string | null; next: string | null } {
  const resourceId = activeDuasResourceId(db);

  if (resourceId === -1) {
    return { previous: null, next: null };
  }

  const previous = db.get<{ duaKey: string }>(
    `SELECT dua_key AS duaKey FROM dua_items WHERE resource_id = ? AND kind = 'quran' AND position = ? LIMIT 1`,
    [resourceId, position - 1],
  );
  const next = db.get<{ duaKey: string }>(
    `SELECT dua_key AS duaKey FROM dua_items WHERE resource_id = ? AND kind = 'quran' AND position = ? LIMIT 1`,
    [resourceId, position + 1],
  );

  return { previous: previous?.duaKey ?? null, next: next?.duaKey ?? null };
}
