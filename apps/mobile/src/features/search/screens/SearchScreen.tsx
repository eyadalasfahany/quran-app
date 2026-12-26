import { FlashList } from '@shopify/flash-list';
import { router } from 'expo-router';
import type { Href } from 'expo-router';
import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { openContentDb, useContentDb } from '@/core/db/content/open';
import { useLocale } from '@/core/i18n';
import { ContentColumn } from '@/core/layout';
import { useTheme } from '@/core/theme';
import { useAzkarAvailable, useQuranReferenceLabel } from '@/features/azkar/data';
import { markDiscovered } from '@/features/discover/store';
import { goBackOr, HOME_TAB } from '@/core/navigation/go-back';
import { azkarHref } from '@/features/azkar/routes';
import { HadithRecentSearches } from '@/features/hadith/components/HadithRecentSearches';
import { HadithSearchResults } from '@/features/hadith/components/HadithSearchResults';
import { HadithStateView } from '@/features/hadith/components/HadithStateView';
import { HADITH_SEARCH_PAGE_SIZE } from '@/features/hadith/data';
import { useHadithAvailable, useHadithSearch } from '@/features/hadith/hooks';
import {
  addHadithRecentSearch,
  clearHadithRecentSearches,
  readHadithRecentSearches,
  removeHadithRecentSearch,
} from '@/features/hadith/recent-searches';
import { readHref } from '@/core/navigation/read-href';
import { hadithHref } from '@/features/hadith/routes';
import { DuaSearchResults } from '@/features/duas/components/DuaSearchResults';
import {
  addDuasRecentSearch,
  clearDuasRecentSearches,
  readDuasRecentSearches,
  removeDuasRecentSearch,
} from '@/features/duas/data/recent-searches';
import { useDuaCaptions, useDuaSearch, useDuasAvailable } from '@/features/duas/data/hooks';
import { duasHref } from '@/features/duas/routes';
import { getWords, type WordRecord } from '@/features/reader/data/words';
import { AzkarSearchIdle } from '@/features/search/components/AzkarSearchIdle';
import { AzkarSearchResults } from '@/features/search/components/AzkarSearchResults';
import { SearchAllPanel } from '@/features/search/components/SearchAllPanel';
import { SearchGuidesResults } from '@/features/search/components/SearchGuidesResults';
import { RecentSearches } from '@/features/search/components/RecentSearches';
import { SearchBar } from '@/features/search/components/SearchBar';
import { PlaceResultsCard } from '@/features/search/components/PlaceResultsCard';
import { SearchFilterChips } from '@/features/search/components/SearchFilterChips';
import { SearchGroupHeading } from '@/features/search/components/SearchGroupHeading';
import { SearchScopeChips } from '@/features/search/components/SearchScopeChips';
import { SearchIdleHint } from '@/features/search/components/SearchIdleHint';
import { SearchMessage } from '@/features/search/components/SearchMessage';
import { SearchResultRow } from '@/features/search/components/SearchResultRow';
import { SearchShowMore } from '@/features/search/components/SearchShowMore';
import { SurahResultRow } from '@/features/search/components/SurahResultRow';
import type { SearchFilter } from '@/features/search/searchFilter';
import { useDebouncedValue } from '@/features/search/hooks/useDebouncedValue';
import {
  addRecentSearch,
  clearRecentSearches,
  readRecentSearches,
  removeRecentSearch,
} from '@/features/search/recentSearches';
import { searchQuran, type SearchResult, SEARCH_PAGE_SIZE } from '@/features/search/searchQuran';
import { readSessionSearchScope, rememberSessionSearchScope, type SearchScope } from '@/features/search/searchScope';
import { KeyboardAvoider, RecentSearches as DuaRecentSearches, Screen } from '@/shared/ui';
import { DiscoverTipCard } from '@/features/discover/components/DiscoverTipCard';

const SEARCH_DEBOUNCE_MS = 150;

export function SearchScreen({ testID = 'screen-search' }: { testID?: string }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const locale = useLocale();
  const { ready } = useContentDb();
  const [query, setQuery] = useState('');
  const [recent, setRecent] = useState(() => readRecentSearches());
  const [resultLimit, setResultLimit] = useState(SEARCH_PAGE_SIZE);
  const [filter, setFilter] = useState<SearchFilter>('all');
  // The Azkar scope exists only once Azkar content is installed (ADR 0031); without it search is Quran only.
  const azkarAvailable = useAzkarAvailable();
  const hadithAvailable = useHadithAvailable();
  const duasAvailable = useDuasAvailable();
  // The last scope the reader picked stays for the rest of the session (search.scope).
  const [scope, setScope] = useState<SearchScope>(readSessionSearchScope);
  // «الكل» first; the Hajj and Umrah scope is last (ADR 0159 §1). A scope that is gone falls back to Quran, as before.
  const scopes: SearchScope[] = ['all', 'quran'];
  if (hadithAvailable) {
    scopes.push('hadith');
  }
  if (azkarAvailable) {
    scopes.push('azkar');
  }
  if (duasAvailable) {
    scopes.push('duas');
  }
  scopes.push('guides');
  const activeScope: SearchScope = scopes.includes(scope) ? scope : 'quran';
  const debouncedQuery = useDebouncedValue(query, SEARCH_DEBOUNCE_MS);
  const activeLimit = query.trim() === debouncedQuery.trim() ? resultLimit : SEARCH_PAGE_SIZE;
  const [hadithRecent, setHadithRecent] = useState(readHadithRecentSearches);
  const [hadithLimit, setHadithLimit] = useState(HADITH_SEARCH_PAGE_SIZE);
  // Only the hadith scope runs the hadith search; the other scopes pass an empty query, which has no tokens.
  const hadith = useHadithSearch({
    query: activeScope === 'hadith' ? debouncedQuery : '',
    scope: null,
    limit: hadithLimit,
  });
  const [duasRecent, setDuasRecent] = useState(readDuasRecentSearches);
  const duaSearch = useDuaSearch(activeScope === 'duas' ? debouncedQuery : '');
  const duaCaptions = useDuaCaptions();
  const quranReference = useQuranReferenceLabel(locale);

  const page = useMemo(() => {
    if (!ready || activeScope !== 'quran' || debouncedQuery.trim().length === 0) {
      return { results: [] as SearchResult[], hasMore: false, parsed: { kind: 'empty' as const } };
    }
    let executor;
    try {
      executor = openContentDb().executor;
    } catch {
      return { results: [] as SearchResult[], hasMore: false, parsed: { kind: 'empty' as const } };
    }
    return searchQuran(executor, debouncedQuery, { filter, limit: activeLimit });
  }, [activeLimit, activeScope, debouncedQuery, filter, ready]);

  // A verse or place query ignores the grouping (a place query names its own), so its rows always show the place.
  const showPlace = page.parsed.kind === 'verse' || page.parsed.kind === 'place' || filter === 'all';

  const verseWordsById = useMemo(() => {
    const map = new Map<number, WordRecord[]>();
    if (!ready) {
      return map;
    }
    let executor;
    try {
      executor = openContentDb().executor;
    } catch {
      return map;
    }
    for (const item of page.results) {
      if (item.kind !== 'verse') {
        continue;
      }
      try {
        map.set(item.verse.id, getWords(executor, item.verse.id));
      } catch {
        map.set(item.verse.id, []);
      }
    }
    return map;
  }, [page.results, ready]);

  const openVerse = useCallback((verseKey: string) => {
    router.push(readHref(verseKey));
  }, []);

  const commitSearch = useCallback((value: string) => {
    const trimmed = value.trim();
    if (trimmed.length === 0) {
      return;
    }
    setRecent(addRecentSearch(trimmed));
    markDiscovered('app.search');
  }, []);

  const onSelectRecent = useCallback(
    (value: string) => {
      setQuery(value);
      setResultLimit(SEARCH_PAGE_SIZE);
      commitSearch(value);
    },
    [commitSearch],
  );

  const commitHadithSearch = useCallback((value: string) => {
    setHadithRecent(addHadithRecentSearch(value));
  }, []);

  const commitDuasSearch = useCallback((value: string) => {
    setDuasRecent(addDuasRecentSearch(value));
  }, []);

  const onSelectHadithRecent = useCallback((value: string) => {
    setQuery(value);
    setHadithLimit(HADITH_SEARCH_PAGE_SIZE);
    setHadithRecent(addHadithRecentSearch(value));
  }, []);

  const selectScope = useCallback((next: SearchScope) => {
    rememberSessionSearchScope(next);
    setScope(next);
  }, []);

  // A hit of «الكل» or of the guides opens its place; the words go to the shared recents first.
  // The words are read through a ref: a keystroke must not change these callbacks and redraw the results.
  const latestQuery = useRef(query);
  useLayoutEffect(() => {
    latestQuery.current = query;
  });
  const commitAllSearch = useCallback(() => commitSearch(latestQuery.current), [commitSearch]);
  const openAllHit = useCallback(
    (href: Href) => {
      commitAllSearch();
      router.push(href);
    },
    [commitAllSearch],
  );

  const selectFilter = useCallback((next: SearchFilter) => {
    setFilter(next);
    setResultLimit(SEARCH_PAGE_SIZE);
  }, []);

  const renderItem = useCallback(
    ({ item }: { item: SearchResult }) => {
      if (item.kind === 'surah') {
        return (
          <SurahResultRow
            chapter={item.chapter}
            onPress={() => {
              commitSearch(query);
              openVerse(`${item.chapter.id}:1`);
            }}
            testID={`search-surah-${item.chapter.id}`}
          />
        );
      }
      if (item.kind === 'places') {
        return (
          <PlaceResultsCard
            onPress={(place) => {
              commitSearch(query);
              openVerse(place.verse.verseKey);
            }}
            places={item.places}
          />
        );
      }
      if (item.kind === 'heading') {
        return (
          <SearchGroupHeading
            chapter={item.chapter}
            count={item.count}
            n={item.n}
            place={item.place}
            variant={item.variant}
          />
        );
      }
      return (
        <SearchResultRow
          chapter={item.chapter}
          highlightedPositions={item.highlightedPositions}
          onPress={() => {
            commitSearch(query);
            openVerse(item.verse.verseKey);
          }}
          showPlace={showPlace}
          testID={`search-verse-${item.verse.id}`}
          verse={item.verse}
          words={verseWordsById.get(item.verse.id) ?? []}
        />
      );
    },
    [commitSearch, openVerse, query, showPlace, verseWordsById],
  );

  const keyExtractor = useCallback((item: SearchResult) => {
    switch (item.kind) {
      case 'surah':
        return `surah-${item.chapter.id}`;
      case 'verse':
        return `verse-${item.verse.id}`;
      case 'places':
        return 'places';
      case 'heading':
        return `heading-${item.place}-${item.n}`;
    }
  }, []);

  const showRecent = query.trim().length === 0;
  // Grouping applies to a Quran number or word; the chips stay put even when the chosen group has no results.
  const showFilters =
    !showRecent && activeScope === 'quran' && (page.parsed.kind === 'number' || page.parsed.kind === 'text');
  // True while the typed query has not yet reached the debounced value that the results are computed from.
  const waitingForDebounce = query.trim().length > 0 && query.trim() !== debouncedQuery.trim();
  const showNoResults =
    !showRecent &&
    !waitingForDebounce &&
    activeScope === 'quran' &&
    debouncedQuery.trim().length > 0 &&
    ready &&
    page.results.length === 0 &&
    page.parsed.kind !== 'empty';
  const placeholder =
    activeScope === 'all'
      ? t('search.placeholderAll')
      : activeScope === 'guides'
        ? t('search.placeholderGuides')
        : activeScope === 'hadith'
          ? t('search.placeholderHadith')
          : activeScope === 'azkar'
            ? t('search.placeholderAzkar')
            : activeScope === 'duas'
              ? t('duas.search.placeholder')
              : t('search.placeholder');
  const showHadithIdle = activeScope === 'hadith' && (showRecent || !hadith.hasTokens);
  const showDuasNoResults =
    activeScope === 'duas' &&
    !showRecent &&
    !waitingForDebounce &&
    debouncedQuery.trim().length > 0 &&
    duaSearch.categories.length === 0 &&
    duaSearch.duas.length === 0;

  // The keyboard lifts the whole column, field and results alike, so the results keep their room in a short
  // (landscape) window. One avoiding view covers both scopes; a nested one would add its padding twice.
  return (
    <Screen testID={testID}>
      <KeyboardAvoider
        style={{ flex: 1 }}
        testID="search-keyboard"
      >
        <ContentColumn>
          <View style={{ gap: theme.space[3], paddingTop: theme.space[2] }}>
            <SearchBar
              onCancel={() => goBackOr(HOME_TAB)}
              onChangeText={(text) => {
                setQuery(text);
                setResultLimit(SEARCH_PAGE_SIZE);
                setHadithLimit(HADITH_SEARCH_PAGE_SIZE);
                if (text.trim().length === 0) {
                  setFilter('all');
                }
              }}
              onSubmit={
                activeScope === 'hadith' ? commitHadithSearch : activeScope === 'duas' ? commitDuasSearch : commitSearch
              }
              placeholder={placeholder}
              value={query}
            />
            {/* The Discover tour's search step (ADR 0053): a search completes it. */}
            <DiscoverTipCard id="app.search" />
            {scopes.length > 1 ? (
              <SearchScopeChips onChange={selectScope} scopes={scopes} value={activeScope} />
            ) : null}
            {showFilters ? <SearchFilterChips onChange={selectFilter} value={filter} /> : null}
          </View>

          {showHadithIdle ? (
            <View style={{ gap: theme.space[4], paddingTop: theme.space[4] }}>
              <HadithRecentSearches
                onClear={() => setHadithRecent(clearHadithRecentSearches())}
                onRemove={(entry) => setHadithRecent(removeHadithRecentSearch(entry))}
                onSelect={onSelectHadithRecent}
                queries={hadithRecent}
              />
              <SearchIdleHint testID="search-hadith-idle-hint" text={t('search.hadithIdleHint')} />
            </View>
          ) : null}

          {!showRecent && activeScope === 'hadith' && hadith.hasTokens && !hadith.pending && hadith.hits.length === 0 ? (
            <View style={{ paddingTop: theme.space[4] }}>
              <HadithStateView kind="noResults" />
            </View>
          ) : null}

          {!showRecent && activeScope === 'hadith' && hadith.hits.length > 0 ? (
            <View style={{ flex: 1 }}>
              <HadithSearchResults
                hasMore={hadith.hasMore}
                hits={hadith.hits}
                key={debouncedQuery}
                onLoadMore={() => {
                  if (hadith.hasMore) {
                    setHadithLimit((current) => current + HADITH_SEARCH_PAGE_SIZE);
                  }
                }}
                onOpen={(hit) => {
                  commitHadithSearch(query);
                  router.push(hadithHref.reader(hit.collection.slug, hit.item.hadithNumber));
                }}
                total={hadith.total}
              />
            </View>
          ) : null}

          {showRecent && activeScope === 'duas' ? (
            <View style={{ gap: theme.space[4], paddingTop: theme.space[4] }}>
              <DuaRecentSearches
                clearLabel={t('duas.search.clear')}
                onClear={() => setDuasRecent(clearDuasRecentSearches())}
                onRemove={(value) => setDuasRecent(removeDuasRecentSearch(value))}
                onSelect={(value) => {
                  setQuery(value);
                  commitDuasSearch(value);
                }}
                queries={duasRecent}
                removeLabel={(value) => t('duas.search.removeRecent', { query: value })}
                testID="search-duas-recent"
                title={t('duas.search.recentTitle')}
              />
              <SearchIdleHint testID="search-duas-idle-hint" text={t('duas.search.hint')} />
            </View>
          ) : null}

          {showRecent && activeScope === 'azkar' ? (
            <View style={{ paddingTop: theme.space[4] }}>
              <AzkarSearchIdle
                onClear={() => setRecent(clearRecentSearches())}
                onRemove={(entry) => setRecent(removeRecentSearch(entry))}
                onSelect={onSelectRecent}
                queries={recent}
              />
            </View>
          ) : null}

          {showRecent && (activeScope === 'all' || activeScope === 'guides') ? (
            <View style={{ gap: theme.space[4], paddingTop: theme.space[4] }}>
              <RecentSearches
                onRemove={(entry) => setRecent(removeRecentSearch(entry))}
                onSelect={onSelectRecent}
                queries={recent}
                testID="search-all-recent"
              />
              <SearchIdleHint
                testID="search-all-idle"
                text={activeScope === 'all' ? t('search.allIdleHint') : t('search.guidesIdleHint')}
              />
            </View>
          ) : null}

          {!showRecent && activeScope === 'all' ? (
            <SearchAllPanel
              enabled
              noResults={t('search.noResults')}
              onOpen={openAllHit}
              onShowAll={selectScope}
              query={debouncedQuery}
            />
          ) : null}

          {!showRecent && activeScope === 'guides' ? (
            <SearchGuidesResults noResults={t('search.noResults')} onOpen={commitAllSearch} query={debouncedQuery} />
          ) : null}

          {showRecent && activeScope === 'quran' ? (
            <View style={{ gap: theme.space[4], paddingTop: theme.space[4] }}>
              <RecentSearches
                onRemove={(entry) => setRecent(removeRecentSearch(entry))}
                onSelect={onSelectRecent}
                queries={recent}
                testID="search-recent"
              />
              <SearchIdleHint testID="search-empty" text={t('search.quranIdleHint')} />
            </View>
          ) : null}

          {showDuasNoResults ? (
            <View style={{ paddingTop: theme.space[4] }}>
              <SearchMessage message={t('duas.search.noResults')} testID="search-duas-no-results" />
            </View>
          ) : null}

          {!showRecent && activeScope === 'duas' && (duaSearch.categories.length > 0 || duaSearch.duas.length > 0) ? (
            <DuaSearchResults
              captions={duaCaptions}
              categories={duaSearch.categories}
              duas={duaSearch.duas}
              onOpenCategory={(categoryId) => {
                commitDuasSearch(query);
                router.push(duasHref.category(categoryId));
              }}
              onOpenHit={(href) => {
                commitDuasSearch(query);
                router.push(href);
              }}
              quranReference={quranReference}
            />
          ) : null}

          {showNoResults ? (
            <View style={{ paddingTop: theme.space[4] }}>
              <SearchMessage message={t('search.noResults')} testID="search-no-results" />
            </View>
          ) : null}

          {!showRecent && activeScope === 'azkar' ? (
            <AzkarSearchResults
              onOpenChapter={(categoryId) => {
                commitSearch(query);
                router.push(azkarHref.category(categoryId));
              }}
              onOpenEntry={(entryKey) => {
                commitSearch(query);
                router.push(azkarHref.entry(entryKey));
              }}
              pending={waitingForDebounce}
              query={debouncedQuery}
            />
          ) : null}

          {!showRecent && activeScope === 'quran' && page.results.length > 0 ? (
            <View style={{ flex: 1, paddingTop: theme.space[2] }}>
              <FlashList
                contentContainerStyle={{ paddingBottom: insets.bottom + theme.space[6], paddingTop: theme.space[2] }}
                data={page.results}
                getItemType={(item) => item.kind}
                key={`${filter}-${debouncedQuery}`}
                showsHorizontalScrollIndicator={false}
                scrollsToTop={false}
                showsVerticalScrollIndicator={false}
                ItemSeparatorComponent={() => <View style={{ height: theme.space[3] }} />}
                keyExtractor={keyExtractor}
                ListFooterComponent={
                  page.hasMore ? (
                    <SearchShowMore onPress={() => setResultLimit((current) => current + SEARCH_PAGE_SIZE)} />
                  ) : null
                }
                renderItem={renderItem}
                testID="search-results"
              />
            </View>
          ) : null}
        </ContentColumn>
      </KeyboardAvoider>
    </Screen>
  );
}
