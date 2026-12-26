import type { SqlExecutor } from '@/core/db/sql-executor';
import { getChapter, listChapters, type ChapterRecord } from '@/features/reader/data/chapters';
import { getVerseByKey, getVersesByIds, type VerseRecord } from '@/features/reader/data/verses';
import { getWords } from '@/features/reader/data/words';

import { buildFtsMatch, rankedHitsSql, rankedMatches } from './ftsQuery';
import { matchedWordPositions } from './highlight';
import { parseQuery, type ParsedQuery } from './parseQuery';
import type { SearchFilter } from './searchFilter';
import { matchSurahNames } from './surahMatch';

export const SEARCH_PAGE_SIZE = 50;

type Place = Exclude<SearchFilter, 'all'>;
type DivisionPlace = Exclude<Place, 'ayah'>;

export type SurahSearchResult = {
  kind: 'surah';
  chapter: ChapterRecord;
};

export type VerseSearchResult = {
  kind: 'verse';
  verse: NonNullable<ReturnType<typeof getVerseByKey>>;
  chapter: ChapterRecord;
  highlightedPositions: number[];
};

/** One division (surah, juz, hizb or rub) for a number, with its first ayah for the reader. */
export type PlaceResult = {
  place: DivisionPlace;
  n: number;
  chapter: ChapterRecord;
  verse: VerseRecord;
};

export type PlacesSearchResult = {
  kind: 'places';
  places: PlaceResult[];
};

/** A group title in the verse list, or the «في N سور» line above a number's ayahs. */
export type HeadingSearchResult = {
  kind: 'heading';
  place: Place;
  n: number;
  count: number;
  chapter?: ChapterRecord;
  variant: 'group' | 'ayahNumber';
};

export type SearchResult = SurahSearchResult | VerseSearchResult | PlacesSearchResult | HeadingSearchResult;

export type SearchResultsPage = {
  results: SearchResult[];
  hasMore: boolean;
  parsed: ParsedQuery;
};

const DIVISION_PLACES: readonly DivisionPlace[] = ['surah', 'juz', 'hizb', 'rub'];

// Fixed column names: a filter picks one of these, user input never reaches SQL.
const GROUP_COLUMN: Record<Place, string> = {
  surah: 'chapter_id',
  juz: 'juz',
  hizb: 'hizb',
  rub: 'rub_el_hizb',
  ayah: 'verse_number',
};

const FIRST_VERSE_COLUMN: Record<Exclude<DivisionPlace, 'surah'>, string> = {
  juz: 'juz',
  hizb: 'hizb',
  rub: 'rub_el_hizb',
};

export function searchQuran(
  db: SqlExecutor,
  rawQuery: string,
  {
    filter = 'all',
    offset = 0,
    limit = SEARCH_PAGE_SIZE,
  }: { filter?: SearchFilter; offset?: number; limit?: number } = {},
): SearchResultsPage {
  const parsed = parseQuery(rawQuery);
  if (parsed.kind === 'empty') {
    return { results: [], hasMore: false, parsed };
  }

  if (parsed.kind === 'verse') {
    const verse = getVerseByKey(db, parsed.verseKey);
    const chapter = verse === undefined ? undefined : getChapter(db, verse.chapterId);
    if (verse !== undefined && chapter !== undefined) {
      return { results: [{ kind: 'verse', verse, chapter, highlightedPositions: [] }], hasMore: false, parsed };
    }
    return { results: [], hasMore: false, parsed };
  }

  if (parsed.kind === 'number') {
    return searchNumber(db, parsed.n, filter, { offset, limit }, parsed);
  }

  if (parsed.kind === 'place') {
    return searchNumber(db, parsed.n, parsed.place, { offset, limit }, parsed);
  }

  return searchText(db, rawQuery, parsed.tokens, filter, { offset, limit }, parsed);
}

function searchNumber(
  db: SqlExecutor,
  n: number,
  filter: SearchFilter,
  { offset, limit }: { offset: number; limit: number },
  parsed: ParsedQuery,
): SearchResultsPage {
  const results: SearchResult[] = [];
  const divisions: readonly DivisionPlace[] = filter === 'all' ? DIVISION_PLACES : filter === 'ayah' ? [] : [filter];
  const places = divisions.flatMap((place) => {
    const found = firstPlace(db, place, n);
    return found === undefined ? [] : [found];
  });
  if (places.length > 0 && offset === 0) {
    results.push({ kind: 'places', places });
  }

  if (filter !== 'all' && filter !== 'ayah') {
    return { results, hasMore: false, parsed };
  }

  const surahCount = countSurahsWithAyah(db, n);
  if (surahCount > 0 && offset === 0) {
    results.push({ kind: 'heading', place: 'ayah', n, count: surahCount, variant: 'ayahNumber' });
  }
  const hits = db.all<{ verseId: number }>(
    'SELECT id AS verseId FROM verses WHERE verse_number = ? ORDER BY id LIMIT ? OFFSET ?',
    [n, limit + 1, offset],
  );
  for (const hit of hits.slice(0, limit)) {
    const verse = verseResult(db, hit.verseId, []);
    if (verse !== undefined) {
      results.push(verse);
    }
  }
  return { results, hasMore: hits.length > limit, parsed };
}

function searchText(
  db: SqlExecutor,
  rawQuery: string,
  tokens: readonly string[],
  filter: SearchFilter,
  { offset, limit }: { offset: number; limit: number },
  parsed: ParsedQuery,
): SearchResultsPage {
  const surahRows: SearchResult[] =
    filter === 'all' || filter === 'surah'
      ? matchSurahNames(listChapters(db), rawQuery).map((chapter): SurahSearchResult => ({ kind: 'surah', chapter }))
      : [];
  const fts = buildFtsMatch(tokens);
  const matches = rankedMatches(tokens);
  if (fts === null || matches === null) {
    return { results: surahRows, hasMore: false, parsed };
  }

  if (filter !== 'all') {
    const grouped = searchTextGrouped(db, fts, filter, tokens, { offset, limit });
    return { results: [...surahRows, ...grouped.results], hasMore: grouped.hasMore, parsed };
  }

  const hits = db.all<{ verseId: number }>(
    `SELECT s.verse_id AS verseId
     FROM (${rankedHitsSql('search_quran')}) AS hits
     JOIN search_quran AS s ON s.rowid = hits.id
     ORDER BY hits.tier, hits.score, s.verse_id
     LIMIT ? OFFSET ?`,
    [...matches, limit + 1, offset],
  );
  const verses = hits.slice(0, limit).flatMap((hit) => {
    const verse = verseResult(db, hit.verseId, tokens);
    return verse === undefined ? [] : [verse];
  });
  return { results: [...surahRows, ...verses], hasMore: hits.length > limit, parsed };
}

// Verses in group order, with a heading before each group's first verse on the page. The heading count is the
// group's total over every match, not this page's count.
function searchTextGrouped(
  db: SqlExecutor,
  fts: string,
  place: Place,
  tokens: readonly string[],
  { offset, limit }: { offset: number; limit: number },
): { results: SearchResult[]; hasMore: boolean } {
  const column = GROUP_COLUMN[place];
  const totals = new Map(
    db
      .all<{ groupKey: number; count: number }>(
        `SELECT v.${column} AS groupKey, COUNT(*) AS count
         FROM search_quran JOIN verses v ON v.id = search_quran.verse_id
         WHERE search_quran MATCH ?
         GROUP BY v.${column}`,
        [fts],
      )
      .map((row) => [row.groupKey, row.count] as const),
  );
  const hits = db.all<{ verseId: number; groupKey: number }>(
    `SELECT search_quran.verse_id AS verseId, v.${column} AS groupKey
     FROM search_quran JOIN verses v ON v.id = search_quran.verse_id
     WHERE search_quran MATCH ?
     ORDER BY v.${column}, v.id
     LIMIT ? OFFSET ?`,
    [fts, limit + 1, offset],
  );

  const results: SearchResult[] = [];
  let openGroup: number | undefined;
  for (const hit of hits.slice(0, limit)) {
    if (hit.groupKey !== openGroup) {
      openGroup = hit.groupKey;
      results.push(groupHeading(db, place, hit.groupKey, totals.get(hit.groupKey) ?? 0));
    }
    const verse = verseResult(db, hit.verseId, tokens);
    if (verse !== undefined) {
      results.push(verse);
    }
  }
  return { results, hasMore: hits.length > limit };
}

function groupHeading(db: SqlExecutor, place: Place, n: number, count: number): HeadingSearchResult {
  const heading: HeadingSearchResult = { kind: 'heading', place, n, count, variant: 'group' };
  return place === 'surah' ? { ...heading, chapter: getChapter(db, n) } : heading;
}

function firstPlace(db: SqlExecutor, place: DivisionPlace, n: number): PlaceResult | undefined {
  const verse = place === 'surah' ? getVerseByKey(db, `${n}:1`) : firstVerseWhere(db, FIRST_VERSE_COLUMN[place], n);
  if (verse === undefined) {
    return undefined;
  }
  const chapter = getChapter(db, verse.chapterId);
  return chapter === undefined ? undefined : { place, n, chapter, verse };
}

function firstVerseWhere(db: SqlExecutor, column: string, n: number): VerseRecord | undefined {
  const id = db.get<{ id: number }>(`SELECT id FROM verses WHERE ${column} = ? ORDER BY id LIMIT 1`, [n])?.id;
  return id === undefined ? undefined : getVersesByIds(db, [id])[0];
}

function countSurahsWithAyah(db: SqlExecutor, n: number): number {
  return db.get<{ count: number }>('SELECT COUNT(DISTINCT chapter_id) AS count FROM verses WHERE verse_number = ?', [n])?.count ?? 0;
}

function verseResult(db: SqlExecutor, verseId: number, tokens: readonly string[]): VerseSearchResult | undefined {
  const verse = getVersesByIds(db, [verseId])[0];
  const chapter = verse === undefined ? undefined : getChapter(db, verse.chapterId);
  if (verse === undefined || chapter === undefined) {
    return undefined;
  }
  return {
    kind: 'verse',
    verse,
    chapter,
    highlightedPositions: tokens.length === 0 ? [] : matchedWordPositions(getWords(db, verseId), tokens),
  };
}
