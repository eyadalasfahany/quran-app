import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { openContentDb } from '@/core/db/content/open';
import { useCatalogVersion } from '@/core/sync/catalog-version';
import { openUserDb } from '@/core/db/user/open';
import { useLocale } from '@/core/i18n';
import { useFavorites, useQuranReferenceLabel, useQuranReferencesLabel } from '@/features/azkar/data';
import { hasPropheticDuas, hasQuranicDuas } from './availability';
import { getPropheticDua, getQuranicDua, listPropheticDuaSections, listQuranicDuas } from './content-repository';
import { categoryName } from './category-labels';
import { listDuaCategories, listDuaCategoryItems } from './categories';
import { listDuaFavoriteList, type DuaFavoriteListCard } from './favorite-cards';
import { liveDuaFavoritesQuery, liveIsDuaFavoriteQuery, liveMyDuasQuery } from './live-queries';
import { readShowArabic, saveShowArabic } from './show-arabic';
import {
  duaFavoriteKeys,
  getSourcedDua,
  getSourcedHadith,
  getDuaGroupTitle,
  getSourcedHadithRef,
  listSunnahHisnChapters,
  resolveSourcedQuranVerses,
} from './sourced-repository';
import { searchDuas, type DuaSearchResult } from './search';
import { listDuaTopics, type DuaTopic } from './topics';
import type { MyDua } from './my-duas-repository';
import type {
  DuaCategory,
  DuaCategoryItem,
  PropheticDuaDetail,
  PropheticDuaSection,
  QuranicDuaDetail,
  QuranicDuaSummary,
  SourcedChapter,
  SourcedDuaDetail,
} from './model';

function readOr<T>(fallback: T, read: () => T): T {
  try {
    return read();
  } catch {
    return fallback;
  }
}

function useContentRevision(): number {
  return useCatalogVersion((state) => state.version);
}

export function useMyDuas(): MyDua[] {
  const { db } = openUserDb();
  const { data } = useLiveQuery(liveMyDuasQuery(db));
  return useMemo(() => data as MyDua[], [data]);
}

/**
 * Whether Duas Menu and Home entry points show (ADR 0017, ADR 0044 part 5). «أدعيتي» needs no content pack, so Duas
 * stays open even before any `duas` or Azkar pack is installed.
 */
export function useDuasAvailable(): boolean {
  return true;
}

export function usePropheticDuasAvailable(): boolean {
  const revision = useContentRevision();

  return useMemo(
    () =>
      readOr(false, () => {
        const { executor } = openContentDb();
        return hasPropheticDuas(executor);
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [revision],
  );
}

export function useQuranicDuasAvailable(): boolean {
  const revision = useContentRevision();

  return useMemo(
    () =>
      readOr(false, () => {
        const { executor } = openContentDb();
        return hasQuranicDuas(executor);
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [revision],
  );
}

export function usePropheticDuaSections(): PropheticDuaSection[] {
  const revision = useContentRevision();

  return useMemo(
    () =>
      readOr([], () => {
        const { executor } = openContentDb();
        return listPropheticDuaSections(executor);
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [revision],
  );
}

export function usePropheticDua(duaKey: string): PropheticDuaDetail | undefined {
  const revision = useContentRevision();

  return useMemo(
    () =>
      readOr(undefined, () => {
        const { executor } = openContentDb();
        return getPropheticDua(executor, duaKey);
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [revision, duaKey],
  );
}

export function useQuranicDuasList(): QuranicDuaSummary[] {
  const revision = useContentRevision();

  return useMemo(
    () =>
      readOr([], () => {
        const { executor } = openContentDb();
        return listQuranicDuas(executor);
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [revision],
  );
}

export function useQuranicDua(duaKey: string): QuranicDuaDetail | undefined {
  const revision = useContentRevision();

  return useMemo(
    () =>
      readOr(undefined, () => {
        const { executor } = openContentDb();
        return getQuranicDua(executor, duaKey);
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [revision, duaKey],
  );
}

/** A sourced dua with its segments (ADR 0105). Re-reads when the catalogue changes. */
export function useSourcedDua(duaKey: string): SourcedDuaDetail | undefined {
  const revision = useContentRevision();

  return useMemo(
    () =>
      readOr(undefined, () => {
        const { executor } = openContentDb();
        return getSourcedDua(executor, duaKey);
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [revision, duaKey],
  );
}

/** The verse texts of a sourced dua's Quran quotes, keyed by `quranSegmentKey` (`DhikrText`). Empty without a dua. */
export function useSourcedQuranVerses(dua: SourcedDuaDetail | undefined): ReadonlyMap<string, readonly string[]> {
  // `dua` itself follows the catalogue revision (`useSourcedDua`), so no revision dependency is needed here.
  return useMemo(
    () =>
      readOr<ReadonlyMap<string, readonly string[]>>(new Map(), () => {
        if (dua === undefined) {
          return new Map();
        }
        const { executor } = openContentDb();
        return resolveSourcedQuranVerses(executor, dua.itemId, dua.resourceId, dua.segments);
      }),
    [dua],
  );
}

/** The whole hadith of an excerpt (its own `dua_hadith` row). Undefined for any other item. */
export function useSourcedHadith(duaKey: string): PropheticDuaDetail | undefined {
  const revision = useContentRevision();

  return useMemo(
    () =>
      readOr(undefined, () => {
        const { executor } = openContentDb();
        return getSourcedHadith(executor, duaKey);
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [revision, duaKey],
  );
}

/** The shipped hadith reference of a sourced dua, when its hadith is installed (ADR 0105 decision 9). */
export function useSourcedHadithRef(duaKey: string): { slug: string; hadithNumber: string } | undefined {
  const revision = useContentRevision();

  return useMemo(
    () =>
      readOr(undefined, () => {
        const { executor } = openContentDb();
        return getSourcedHadithRef(executor, duaKey);
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [revision, duaKey],
  );
}

/** The title of a sourced dua's own group (ADR 0105 header fallback). Null when the group or its title is missing. */
export function useDuaGroupTitle(groupId: number | null): string | null {
  const revision = useContentRevision();

  return useMemo(
    () =>
      readOr<string | null>(null, () => {
        const { executor } = openContentDb();
        return getDuaGroupTitle(executor, groupId);
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [revision, groupId],
  );
}

/** The Hisn chapters from the Duas v2 pack (ADR 0105 addendum), in chapter order, each with its count. */
export function useSunnahHisnChapters(): SourcedChapter[] {
  const revision = useContentRevision();

  return useMemo(
    () =>
      readOr<SourcedChapter[]>([], () => {
        const { executor } = openContentDb();
        return listSunnahHisnChapters(executor);
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [revision],
  );
}

/**
 * Whether a dua is a favourite, under its key or any old alias key (ADR 0105, decision 7). Live: it follows user.db change
 * events, as `useIsFavorite` does for Azkar.
 */
export function useDuaFavoriteKeys(duaKey: string): string[] {
  const revision = useContentRevision();
  return useMemo(
    () =>
      readOr([duaKey], () => {
        const { executor } = openContentDb();
        return duaFavoriteKeys(executor, duaKey);
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [revision, duaKey],
  );
}

export function useIsDuaFavorite(duaKey: string): boolean {
  const keys = useDuaFavoriteKeys(duaKey);
  const { db } = openUserDb();
  const { data } = useLiveQuery(liveIsDuaFavoriteQuery(db, keys), [keys.join('\n')]);
  return data.length > 0;
}

/** «Show Arabic» (English Duas UI): the remembered choice and its setter. Default off; never synced. */
export function useShowArabic(): [boolean, (value: boolean) => void] {
  const [value, setValue] = useState(readShowArabic);
  const update = useCallback((next: boolean) => {
    setValue(saveShowArabic(next));
  }, []);
  return [value, update];
}

/**
 * The favourites list (screens/, #DuasFavorites): Duas favourites and saved Hisn duas, newest first across both. A
 * Quranic card carries its surah and verses (never the verse text); a prophetic card carries its title. Live: it follows
 * both the Duas and the Azkar favourites. Re-reads when the content revision changes.
 */
export function useDuaFavoriteCards(): DuaFavoriteListCard[] {
  const revision = useContentRevision();
  const locale = useLocale();
  const quranReference = useQuranReferenceLabel(locale);
  const quranReferences = useQuranReferencesLabel(locale);
  const { db } = openUserDb();
  const { data: favorites } = useLiveQuery(liveDuaFavoritesQuery(db));
  const { data: azkarFavorites } = useFavorites();

  return useMemo(
    () =>
      readOr<DuaFavoriteListCard[]>([], () => {
        const { executor } = openContentDb();
        return listDuaFavoriteList(executor, favorites, azkarFavorites, quranReference, quranReferences);
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [azkarFavorites, favorites, quranReference, quranReferences, revision],
  );
}

const NO_SEARCH: DuaSearchResult = { categories: [], duas: [] };

/**
 * Duas search for one query (screens/, #DuasSearch). Category names are read in the current language. Re-reads when the
 * catalogue changes or the language does. An empty query returns nothing.
 */
export function useDuaSearch(query: string): DuaSearchResult {
  const revision = useContentRevision();
  const { t } = useTranslation();
  const locale = useLocale();

  return useMemo(() => {
    if (query.trim().length === 0) {
      return NO_SEARCH;
    }
    return readOr<DuaSearchResult>(NO_SEARCH, () => {
      const { executor } = openContentDb();
      return searchDuas(executor, query, (category) => categoryName(category, t, locale));
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, t, locale, revision]);
}

/** The Duas categories (ADR 0091), in display order. Re-reads when the catalogue changes. */
/**
 * The caption of a search hit's category, by route id: the name of each Duas category, and the title of each Hisn chapter
 * (`sunnahhisn:<groupId>`), as the Duas search and the app-wide search show them.
 */
export function useDuaCaptions(): Map<string, string> {
  const { t } = useTranslation();
  const locale = useLocale();
  const categories = useDuaCategories();
  const chapters = useSunnahHisnChapters();

  return useMemo(
    () =>
      new Map<string, string>([
        ...categories.map((category) => [category.id, categoryName(category, t, locale)] as const),
        ...chapters.map((chapter) => [`sunnahhisn:${chapter.id}`, chapter.title] as const),
      ]),
    [categories, chapters, t, locale],
  );
}

export function useDuaCategories(): DuaCategory[] {
  const revision = useContentRevision();

  return useMemo(
    () =>
      readOr<DuaCategory[]>([], () => {
        const { executor } = openContentDb();
        return listDuaCategories(executor);
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [revision],
  );
}

/** The Duas topics across sources (ADR 0092), in display order. Re-reads when the catalogue changes. */
export function useDuaTopics(): DuaTopic[] {
  const revision = useContentRevision();

  return useMemo(
    () =>
      readOr<DuaTopic[]>([], () => {
        const { executor } = openContentDb();
        return listDuaTopics(executor);
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [revision],
  );
}

/** The cards of one Duas category. A Quranic card's reference follows the locale; re-reads on a catalogue change. */
export function useDuaCategoryItems(categoryId: string): DuaCategoryItem[] {
  const revision = useContentRevision();
  const locale = useLocale();
  const quranReference = useQuranReferenceLabel(locale);

  return useMemo(
    () =>
      readOr<DuaCategoryItem[]>([], () => {
        const { executor } = openContentDb();
        return listDuaCategoryItems(executor, categoryId, quranReference);
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [categoryId, quranReference, revision],
  );
}
