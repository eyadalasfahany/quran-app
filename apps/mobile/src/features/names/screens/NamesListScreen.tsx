import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { openContentDb } from '@/core/db/content/open';
import { formatNumber, useLocale } from '@/core/i18n';
import { ContentColumn } from '@/core/layout';
import { MENU_TAB } from '@/core/navigation/go-back';
import { useSideClear } from '@/core/layout/useSideClear';
import { useTheme } from '@/core/theme';
import { KeyboardAwareScrollView, Screen, ViewModeSwitch } from '@/shared/ui';
import { useOpenHadith } from '@/features/hadith/hooks/useOpenHadith';
import { IndexHero } from '@/shared/ui/IndexHero';

import { NamesArchTitle } from '../components/NamesArchTitle';
import { NamesEmptyState } from '../components/NamesEmptyState';
import { NamesGrid } from '../components/NamesGrid';
import { NamesList } from '../components/NamesList';
import { NamesSearchField } from '../components/NamesSearchField';
import { NamesUnavailableState } from '../components/NamesUnavailableState';
import { toggleNameFavourite } from '../data/favorites-repository';
import { useNamesAvailable, useNamesListMeta, useNamesSummaries, useNamesViewMode } from '../data/hooks';
import { searchNames } from '../data/search';
import { namesSourceHadith } from '../data/source-hadith';
import { goBackOr, namesHref } from '../routes';

/** The 99 Names list (frame «AsmaaListV2»): the index arch hero with the title, then search, grid or list, and the cards. */
export function NamesListScreen({ testID = 'screen-names-list' }: { testID?: string }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const sideClear = useSideClear();
  const locale = useLocale();
  const available = useNamesAvailable();
  const listMeta = useNamesListMeta();
  const openHadith = useOpenHadith();
  const sourceHadith = namesSourceHadith(listMeta?.listSlug);
  const summaries = useNamesSummaries();
  const [viewMode, setViewMode] = useNamesViewMode();
  const [query, setQuery] = useState('');
  const [, setFavouriteTick] = useState(0);
  const toggleFavourite = (slug: string) => {
    toggleNameFavourite(slug);
    setFavouriteTick((value) => value + 1);
  };

  const filtered = useMemo(() => {
    if (query.trim() === '') {
      return summaries;
    }
    const { executor } = openContentDb();
    const slugs = new Set(searchNames(executor, query));
    return summaries.filter((item) => slugs.has(item.nameSlug));
  }, [query, summaries]);

  const openDetail = (slug: string) => router.push(namesHref.detail(slug));
  const ready = available && summaries.length > 0;

  return (
    <Screen railInset={false} sideInsets={false} testID={testID} topInset={false}>
      <KeyboardAwareScrollView contentContainerStyle={{ paddingBottom: theme.space[8] }}>
        <IndexHero
          archTop={77}
          caption={ready ? t('names.list.count', { count: summaries.length, n: formatNumber(summaries.length, locale) }) : undefined}
          lastRead={
            <NamesArchTitle
              onSourcePress={sourceHadith && (() => openHadith(sourceHadith.collection, sourceHadith.hadithNumber))}
              sourceLabel={listMeta?.sourceLabelAr}
              title={t('names.list.title')}
            />
          }
          onBack={() => goBackOr(MENU_TAB)}
          testID="names-hero"
        />
        <View style={sideClear}>
          <ContentColumn gutter={theme.size.gutterHome}>
            <View style={{ gap: 14 }}>
              {!available ? (
                <NamesUnavailableState />
              ) : summaries.length === 0 ? (
                <NamesEmptyState />
              ) : (
                <>
                  <NamesSearchField onChangeText={setQuery} value={query} />
                  <ViewModeSwitch mode={viewMode} onChange={setViewMode} testID="names-view-switch" />
                  {viewMode === 'grid' ? (
                    <NamesGrid items={filtered} onFavouritePress={toggleFavourite} onOpen={openDetail} />
                  ) : (
                    <NamesList items={filtered} onFavouritePress={toggleFavourite} onOpen={openDetail} />
                  )}
                </>
              )}
            </View>
          </ContentColumn>
        </View>
      </KeyboardAwareScrollView>
    </Screen>
  );
}
