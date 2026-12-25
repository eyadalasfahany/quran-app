import { router } from 'expo-router';
import { useMemo, type ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';

import { useContentDb } from '@/core/db/content/open';
import { ContentColumn, WIDE_COLUMN_MAX_WIDTH } from '@/core/layout';
import { HIDDEN_SCROLL_INDICATORS } from '@/core/layout/hide-scroll-indicators';
import { useSideClear } from '@/core/layout/useSideClear';
import { goBackOr } from '@/core/navigation/go-back';
import { storageKeys } from '@/core/storage/mmkv';
import { useViewMode } from '@/core/storage/useViewMode';
import { useTheme } from '@/core/theme';
import { IconButton, Screen, ViewModeSwitch } from '@/shared/ui';

import { CollectionHeader } from '../components/CollectionHeader';
import { HadithBookList } from '../components/HadithBookList';
import { HadithBrowseFallback } from '../components/HadithBrowseFallback';
import { HadithHadithList } from '../components/HadithHadithList';
import { HadithIndexHero } from '../components/HadithIndexHero';
import { useBookHadith, useHadithBooks, useHadithCollection } from '../hooks';
import { useHadithBookmarks } from '../personal';
import { hadithHref } from '../routes';

const SEARCH = { ios: 'magnifyingglass', android: 'search' } as const;
// No book has this id; the hooks return nothing for it, so a collection without a sole book reads nothing.
const NO_BOOK = -1;
// Frame HadithBooksV2: the cover starts at 150.
const ARCH_TOP = 51;

/**
 * One collection (frame HadithBooksV2). A multi-book collection lists its books as arch tiles or rows, under the collection's
 * hero; a single-book collection (soleBookId set) lists its hadith directly under the same hero. The decision is the soleBookId,
 * never the slug.
 */
export function HadithCollectionScreen({ slug, testID = 'screen-hadith-collection' }: { slug: string; testID?: string }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { ready } = useContentDb();
  const collection = useHadithCollection(slug);
  const books = useHadithBooks(slug);
  const soleBookId = collection?.soleBookId ?? null;
  const single = useBookHadith(slug, soleBookId ?? NO_BOOK);
  const bookmarks = useHadithBookmarks();
  const [viewMode, setViewMode] = useViewMode(storageKeys.hadithViewMode);
  const sideClear = useSideClear();
  const savedNumbers = useMemo(
    () => new Set(bookmarks.filter((bookmark) => bookmark.collectionSlug === slug).map((bookmark) => bookmark.hadithNumber)),
    [bookmarks, slug],
  );

  const back = () => goBackOr(hadithHref.home);

  // The loading and not-found states keep the browse header with its back button.
  if (!ready || collection === undefined) {
    return (
      <Screen testID={testID}>
        <ContentColumn gutter={theme.size.gutterList}>
          <HadithBrowseFallback kind={ready ? 'notFound' : 'loading'} onBack={back} />
        </ContentColumn>
      </Screen>
    );
  }

  const search = (
    <IconButton icon={SEARCH} label={t('hadith.list.search')} onPress={() => router.push(hadithHref.search)} testID={`${testID}-search`} variant="raised" />
  );
  const hero = (
    <HadithIndexHero
      archTop={ARCH_TOP}
      lastRead={
        <CollectionHeader
          booksCount={collection.booksCount}
          collection={collection}
          soleBook={soleBookId !== null}
          totalHadith={collection.totalHadith}
        />
      }
      onBack={back}
      trailing={search}
    />
  );

  if (soleBookId !== null) {
    const list: ReactElement = (
      <HadithHadithList
        bottomInset={theme.space[8]}
        hasMore={single.hasMore}
        header={hero}
        inColumn
        items={single.items}
        onLoadMore={single.loadMore}
        onOpen={(item) => router.push(hadithHref.reader(slug, item.hadithNumber))}
        savedNumbers={savedNumbers}
      />
    );
    return (
      <Screen railInset={false} sideInsets={false} testID={testID} topInset={false}>
        {list}
      </Screen>
    );
  }

  return (
    <Screen railInset={false} sideInsets={false} testID={testID} topInset={false}>
      <ScrollView {...HIDDEN_SCROLL_INDICATORS} contentContainerStyle={{ paddingBottom: theme.space[8] }}>
        {hero}
        <View style={sideClear}>
          <ContentColumn gutter={theme.size.gutterHome} maxWidth={WIDE_COLUMN_MAX_WIDTH}>
            <View style={{ gap: 12 }}>
              <ViewModeSwitch mode={viewMode} onChange={setViewMode} testID="hadith-view-switch" />
              <HadithBookList books={books} mode={viewMode} onOpen={(book) => router.push(hadithHref.book(slug, book.id))} />
            </View>
          </ContentColumn>
        </View>
      </ScrollView>
    </Screen>
  );
}
