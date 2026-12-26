import type { Href } from 'expo-router';
import type { TFunction } from 'i18next';

import type { SqlExecutor } from '@/core/db/sql-executor';
import type { Locale } from '@/core/i18n/locale';
import { formatNumber } from '@/core/i18n/numbers';
import { azkarHref } from '@/features/azkar/routes';
import { searchAzkarEntries } from '@/features/azkar/data/search';
import { categoryName } from '@/features/duas/data/category-labels';
import { duaHitView } from '@/features/duas/data/search-hit';
import { searchDuas } from '@/features/duas/data/search';
import { duasHref } from '@/features/duas/routes';
import { formatHadithNumber } from '@/features/hadith/format';
import { loadHadithHits, canSearchHadithAll, type HitRow } from '@/features/hadith/data/search';
import { hadithHref } from '@/features/hadith/routes';
import { hadithNumberText } from '@/features/hadith/number-text';
import { collectionTitle } from '@/features/hadith/titles';
import { getNameBySlug } from '@/features/names/data/content-repository';
import { searchNames } from '@/features/names/data/search';
import { namesHref } from '@/features/names/routes';
import { chapterDisplayName, getChapter } from '@/features/reader/data/chapters';
import { getWords } from '@/features/reader/data/words';
import { parseQuery } from '@/features/search/parseQuery';
import { searchQuran, type SearchResult } from '@/features/search/searchQuran';
import { seerahHref } from '@/features/seerah/routes';

import { searchAppPages, type AppPageHit } from './appPages';
import { searchGuides } from './guideSearch';
import type { GuideIndex } from './guideIndex';
import { seerahTitleIndex } from './seerahTitles';
import { findWords, mainMatch, originalRange } from './wordMatch';
import { wordSnippet } from './snippet';
import { groupOf, GROUP_FETCH, type GroupTask, type SearchAllGroup, type SearchAllHit } from './searchAll';
import { normalizeWithMap, queryWords } from './normalizedText';

export type SearchAllAvailability = {
  hadith: boolean;
  azkar: boolean;
  duas: boolean;
  names: boolean;
  seerah: boolean;
};

export type SearchAllDeps = {
  query: string;
  locale: Locale;
  t: TFunction;
  /** The sync connection to `content.db`, or null while it is not open. */
  executor: SqlExecutor | null;
  available: SearchAllAvailability;
  /** Where the Listen page opens (its tab in a wide window, or its route). */
  listenHref: Href;
  guideIndex: () => Promise<GuideIndex>;
  /** One hadith query at a time (`createLatestGate`). Resolves undefined when the query was replaced. */
  hadithGate: (task: () => Promise<HitRow[]>, isCurrent: () => boolean) => Promise<HitRow[] | undefined>;
  readHadithRows: (query: string, limit: number) => Promise<HitRow[]>;
  isCurrent: () => boolean;
};

/** Where the main query word stands in a text (`mainMatch`), as a range of the text itself. */
function mainRange(text: string, tokens: readonly string[]): { start: number; end: number } | null {
  const form = normalizeWithMap(text);
  const main = mainMatch(findWords(form, tokens), tokens);
  return main === null ? null : originalRange(form, main);
}

/** The first range of a list, or null. */
function firstRange(ranges: readonly { start: number; end: number }[]): { start: number; end: number } | null {
  return ranges[0] ?? null;
}

/** The sections of one query, as tasks: each runs on its own turn (ADR 0159 §5). Only the ones whose content is installed. */
export function buildSearchAllTasks(deps: SearchAllDeps): GroupTask[] {
  const { query, locale, t, executor, available, isCurrent } = deps;
  const tokens = queryWords(query);
  const tasks: GroupTask[] = [];
  const db = (): SqlExecutor => {
    if (executor === null) {
      throw new Error('content.db is not open');
    }
    return executor;
  };

  // Places (surah names, verse keys, page and juz numbers) and the Quran verses come from one search.
  tasks.push({
    id: 'places',
    run: () => quranGroups(db(), query),
  });

  tasks.push({
    id: 'pages',
    run: () =>
      groupOf(
        'pages',
        searchAppPages(tokens, (key) => t(key as never), GROUP_FETCH).map((hit: AppPageHit) => ({
          kind: 'text' as const,
          key: `page-${hit.id}`,
          snippet: { text: hit.title, highlight: null },
          arabic: false,
          href: hit.id === 'listen' ? deps.listenHref : (hit.href as Href),
        })),
      ),
  });

  if (available.hadith && canSearchHadithAll(tokens)) {
    tasks.push({
      id: 'hadith',
      background: true,
      run: async () => {
        const rows = await deps.hadithGate(() => deps.readHadithRows(query, GROUP_FETCH), isCurrent);
        if (rows === undefined || !isCurrent()) {
          return [];
        }
        const hits = loadHadithHits(db(), rows, query).map((hit): SearchAllHit => {
          const label = hadithNumberText({
            hadithNumber: hit.item.hadithNumber,
            numberFirst: hit.item.numberFirst,
            numberLast: hit.item.numberLast,
          });
          return {
            kind: 'text',
            key: `hadith-${hit.collection.slug}-${hit.item.id}`,
            caption: `${collectionTitle(hit.collection, locale, t)} · ${formatHadithNumber(label, locale)}`,
            snippet: wordSnippet(hit.item.textAr, mainRange(hit.item.textAr, tokens) ?? firstRange(hit.ranges)),
            arabic: true,
            href: hadithHref.reader(hit.collection.slug, hit.item.hadithNumber),
          };
        });
        return groupOf('hadith', hits);
      },
    });
  }

  tasks.push({
    id: 'guides',
    run: async () => {
      const index = await deps.guideIndex();
      if (!isCurrent()) {
        return [];
      }
      const hits = searchGuides(index, tokens, GROUP_FETCH).map(
        (hit): SearchAllHit => ({
          kind: 'text',
          key: `guide-${hit.kind}-${hit.href}`,
          caption: hit.inTitle ? hit.subtitle : `${hit.subtitle} · ${hit.title}`,
          snippet: hit.snippet,
          arabic: !hit.inTitle,
          href: hit.href,
        }),
      );
      return groupOf('guides', hits);
    },
  });

  if (available.azkar) {
    tasks.push({
      id: 'azkar',
      run: () =>
        groupOf(
          'azkar',
          searchAzkarEntries(db(), query, GROUP_FETCH).map(
            (hit): SearchAllHit => ({
              kind: 'text',
              key: `azkar-${hit.entryKey}`,
              snippet: wordSnippet(hit.preview, hit.highlight),
              arabic: true,
              href: azkarHref.entry(hit.entryKey),
            }),
          ),
        ),
    });
  }

  if (available.duas) {
    tasks.push({
      id: 'duas',
      run: () => {
        const result = searchDuas(db(), query, (category) => categoryName(category, t as never, locale), GROUP_FETCH);
        const quranFallback = t('search.scope.quran');
        const categories = result.categories.map(
          (item): SearchAllHit => ({
            kind: 'text',
            key: `dua-category-${item.category.id}`,
            snippet: wordSnippet(item.label, item.highlight),
            arabic: false,
            href: duasHref.category(item.category.id),
          }),
        );
        const duas = result.duas.map((hit): SearchAllHit => {
          const view = duaHitView(hit, (ref) => quranReference(db(), ref, locale, t), quranFallback);
          return {
            kind: 'text',
            key: `dua-${hit.key}`,
            snippet: wordSnippet(view.preview, view.highlight),
            arabic: true,
            href: view.href,
          };
        });
        return groupOf('duas', [...categories, ...duas]);
      },
    });
  }

  if (available.names) {
    tasks.push({
      id: 'names',
      run: () =>
        groupOf(
          'names',
          searchNames(db(), query, GROUP_FETCH).flatMap((slug): SearchAllHit[] => {
            const name = getNameBySlug(db(), slug);
            return name === null
              ? []
              : [{ kind: 'text', key: `name-${slug}`, snippet: { text: name.nameAr, highlight: null }, arabic: true, href: namesHref.detail(slug) }];
          }),
        ),
    });
  }

  if (available.seerah) {
    tasks.push({
      id: 'seerah',
      run: () => {
        const hits: SearchAllHit[] = [];
        for (const title of seerahTitleIndex(db())) {
          const found = findWords(title.form, tokens);
          if (found.every((range) => range !== null)) {
            const first = mainMatch(found, tokens);
            hits.push({
              kind: 'text',
              key: `seerah-${title.id}`,
              snippet: { text: title.title, highlight: first === null ? null : originalRange(title.form, first) },
              arabic: true,
              href: seerahHref.event(title.id),
            });
          }
          if (hits.length >= GROUP_FETCH) {
            break;
          }
        }
        return groupOf('seerah', hits);
      },
    });
  }

  return tasks;
}

/** The label of a Quran passage: the surah's name and the verses. Null when the surah is unknown. */
function quranReference(
  executor: SqlExecutor,
  ref: { surah: number; verseFrom: number; verseTo: number },
  locale: Locale,
  t: TFunction,
): string | null {
  const chapter = getChapter(executor, ref.surah);
  if (chapter === undefined) {
    return null;
  }
  const from = formatNumber(ref.verseFrom, locale);
  const verses = ref.verseTo === ref.verseFrom ? from : `${from}–${formatNumber(ref.verseTo, locale)}`;
  return t('azkar.browse.quranReference', { name: chapterDisplayName(chapter, locale), verses }) as string;
}

/**
 * The Quran part of the search: the places group (surah rows and the place card, or a verse named by its key) and the
 * verses group. Both come from one `searchQuran` call. A word query needs two letters, as the Quran scope does.
 */
function quranGroups(executor: SqlExecutor, query: string): SearchAllGroup[] {
  const parsed = parseQuery(query);
  if (parsed.kind === 'empty' || (parsed.kind === 'text' && parsed.normalized.replace(/\s/gu, '').length < 2)) {
    return [];
  }
  const page = searchQuran(executor, query, { filter: 'all', limit: GROUP_FETCH });
  const verseKey = parsed.kind === 'verse';
  const places: SearchAllHit[] = [];
  const verses: SearchAllHit[] = [];
  page.results.forEach((result, index) => {
    const mapped = mapQuranResult(executor, result, verseKey, index);
    if (mapped === null) {
      return;
    }
    (mapped.group === 'places' ? places : verses).push(mapped.hit);
  });
  return [...groupOf('places', places), ...groupOf('quran', verses)];
}

function mapQuranResult(
  executor: SqlExecutor,
  result: SearchResult,
  verseKey: boolean,
  index: number,
): { group: 'places' | 'quran'; hit: SearchAllHit } | null {
  switch (result.kind) {
    case 'surah':
      return { group: 'places', hit: { kind: 'surah', key: `surah-${result.chapter.id}`, chapter: result.chapter } };
    case 'places':
      return { group: 'places', hit: { kind: 'places', key: `places-${index}`, places: result.places } };
    case 'verse':
      return {
        group: verseKey ? 'places' : 'quran',
        hit: {
          kind: 'verse',
          key: `verse-${result.verse.id}`,
          verse: result.verse,
          chapter: result.chapter,
          words: getWords(executor, result.verse.id),
          highlightedPositions: result.highlightedPositions,
        },
      };
    case 'heading':
      return null;
  }
}
