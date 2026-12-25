import { router } from 'expo-router';
import { useMemo, type ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { useContentDb } from '@/core/db/content/open';
import { ContentColumn } from '@/core/layout';
import { goBackOr } from '@/core/navigation/go-back';
import { useTheme } from '@/core/theme';
import { IconButton, Screen } from '@/shared/ui';

import { BookHeader } from '../components/BookHeader';
import { HadithBrowseFallback } from '../components/HadithBrowseFallback';
import { HadithChapterList } from '../components/HadithChapterList';
import { HadithHadithList } from '../components/HadithHadithList';
import { HadithIndexHero } from '../components/HadithIndexHero';
import { useBookHadith, useBookOutline, useHadithBook, useHadithCollection } from '../hooks';
import { useHadithBookmarks } from '../personal';
import { hadithHref } from '../routes';

const SEARCH = { ios: 'magnifyingglass', android: 'search' } as const;
// No book has this id: the hooks read nothing for it while the route id is unknown.
const NO_BOOK = -1;

/**
 * One book (frame HadithChaptersV2). A chaptered book lists its outline (chapters and runs of chapterless hadith, ADR 0076
 * option B) under the book's hero; a flat book lists its hadith under the same hero.
 */
export function HadithBookScreen({
  slug,
  bookId,
  testID = 'screen-hadith-book',
}: {
  slug: string;
  bookId: number | null;
  testID?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { ready } = useContentDb();
  const id = bookId ?? NO_BOOK;
  const book = useHadithBook(slug, id);
  const collection = useHadithCollection(slug);
  const outline = useBookOutline(slug, id);
  const hadith = useBookHadith(slug, id);
  const bookmarks = useHadithBookmarks();
  const savedNumbers = useMemo(
    () => new Set(bookmarks.filter((bookmark) => bookmark.collectionSlug === slug).map((bookmark) => bookmark.hadithNumber)),
    [bookmarks, slug],
  );

  const back = () => goBackOr(hadithHref.collection(slug));

  if (!ready || bookId === null || book === undefined || collection === undefined) {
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
  const header = (
    <HadithIndexHero
      lastRead={<BookHeader
          book={book}
          chaptersCount={book.hasChapters ? outline.filter((item) => item.kind === 'chapter').length : 0}
          collection={collection}
        />}
      onBack={back}
      trailing={search}
    />
  );

  let body: ReactElement;
  if (book.hasChapters) {
    body = (
      <HadithChapterList
        header={header}
        items={outline}
        onOpenChapter={(chapter) => router.push(hadithHref.openChapter(slug, book.id, chapter))}
        onOpenRun={(run) => router.push(hadithHref.run(slug, book.id, run.firstPosition, run.lastPosition))}
      />
    );
  } else {
    body = (
      <HadithHadithList
        bottomInset={theme.space[8]}
        hasMore={hadith.hasMore}
        header={header}
        inColumn
        items={hadith.items}
        onLoadMore={hadith.loadMore}
        onOpen={(item) => router.push(hadithHref.reader(slug, item.hadithNumber))}
        savedNumbers={savedNumbers}
      />
    );
  }

  return (
    <Screen railInset={false} sideInsets={false} testID={testID} topInset={false}>
      <View style={{ flex: 1 }}>{body}</View>
    </Screen>
  );
}
