import { router } from 'expo-router';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';

import { useContentDb } from '@/core/db/content/open';
import { useLocale } from '@/core/i18n';
import { ContentColumn, WIDE_COLUMN_MAX_WIDTH } from '@/core/layout';
import { HIDDEN_SCROLL_INDICATORS } from '@/core/layout/hide-scroll-indicators';
import { storageKeys } from '@/core/storage/mmkv';
import { useViewMode } from '@/core/storage/useViewMode';
import { useSideClear } from '@/core/layout/useSideClear';
import { useTheme } from '@/core/theme';
import { ArchPanel, ArchTile, ArchTileGrid, EmptyState, IconButton, Screen, SearchPill, ViewModeSwitch } from '@/shared/ui';
import { IndexCard } from '@/shared/ui/IndexCard';
import { IndexHero } from '@/shared/ui/IndexHero';
import { AzkarSectionTitle } from '@/features/azkar/components/AzkarSectionTitle';

import { DuaBookRail, type DuaBookRailItem } from '../components/DuaBookRail';
import { DuasHomeSkeleton } from '../components/DuasHomeSkeleton';
import { DuasMineCard } from '../components/DuasMineCard';
import { categoryCountText } from '../data/category-labels';
import { duaHomeGroups, duaHomeTiles, type DuaHadithBookTile } from '../data/home-tiles';
import { useDuaCategories, useDuaTopics, useMyDuas } from '../data/hooks';
import { duasHref, goBackOr } from '../routes';

const BOOKMARK = { ios: 'bookmark', android: 'bookmark' } as const;
const UNAVAILABLE_ICON = { ios: 'book.closed', android: 'book' } as const;

/** The arch's text starts this far below the top row, as the frame draws it (cs-arch top 208). */
const ARCH_TOP = 109;
/** Half of the title and its note, so they stay in the middle of an iPad's larger arch. */
const ARCH_CONTENT_HALF = 46;

/**
 * Duas home (screens/, #DuasHomeV2 and #DuasHomeV2Dark, ADR 0149 decision 4): the arch hero with the title and note and
 * the favourites button, the search pill, the «أدعيتي» card, then three groups: «القرآن الكريم» (one row), «كتب الحديث»
 * (a rail of book covers) and «المواضيع» (the HadeethEnc groups and the topics, grid or list). An empty group draws no
 * heading. Loading shows the skeleton; with no content, the unavailable state replaces the groups (the frame).
 */
export function DuasHomeScreen({ testID = 'screen-duas-home' }: { testID?: string }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const sideClear = useSideClear();
  const locale = useLocale();
  const { ready } = useContentDb();
  const myDuas = useMyDuas();
  const categories = useDuaCategories();
  const topics = useDuaTopics();
  const [viewMode, setViewMode] = useViewMode(storageKeys.duasViewMode);

  const tiles = useMemo(() => duaHomeTiles(categories, topics, t, locale), [categories, topics, t, locale]);
  const groups = useMemo(() => duaHomeGroups(tiles), [tiles]);
  const available = tiles.length > 0;
  const body = ready && available;
  const showChrome = !ready || available;

  const openTopic = (id: string) => router.push(duasHref.category(id));
  const bookItem = (book: DuaHadithBookTile): DuaBookRailItem => ({
    id: book.id,
    name: book.name,
    countText: categoryCountText(book.count, locale, t),
    collectionSlug: book.collectionSlug,
    onPress: () => openTopic(book.id),
  });

  return (
    <Screen railInset={false} sideInsets={false} testID={testID} topInset={false}>
      <ScrollView {...HIDDEN_SCROLL_INDICATORS} contentContainerStyle={{ paddingBottom: theme.space[8] }}>
        <IndexHero
          archTop={ARCH_TOP}
          contentHalfHeight={ARCH_CONTENT_HALF}
          lastRead={<ArchPanel notes={[t('duas.home.archNote')]} title={t('duas.home.title')} titleIsHeader titleSize={46} />}
          onBack={() => goBackOr(duasHref.homeTab)}
          rowMaxWidth={WIDE_COLUMN_MAX_WIDTH}
          testID="duas-home-hero"
          trailing={
            showChrome ? (
              <IconButton
                icon={BOOKMARK}
                label={t('duas.home.favourites')}
                onPress={() => router.push(duasHref.favorites)}
                testID="duas-home-favorites"
                variant="raised"
              />
            ) : undefined
          }
        />
        <View style={sideClear}>
          <ContentColumn gutter={theme.size.gutterHome} maxWidth={WIDE_COLUMN_MAX_WIDTH} testID="duas-home-column">
            <View style={{ gap: 12 }}>
              {showChrome ? (
                <SearchPill label={t('duas.home.searchPlaceholder')} onPress={() => router.push(duasHref.search)} testID="duas-home-search" />
              ) : null}
              {!ready ? <DuasHomeSkeleton /> : null}
              {ready && !available ? (
                <EmptyState
                  body={t('duas.home.unavailableBody')}
                  icon={UNAVAILABLE_ICON}
                  testID="duas-unavailable"
                  title={t('duas.home.unavailableTitle')}
                />
              ) : null}
              {body ? (
                <>
                  <DuasMineCard count={myDuas.length} onPress={() => router.push(duasHref.mine)} />
                  {groups.quran.length > 0 ? (
                    <View style={{ gap: 12, marginTop: 8 }} testID="duas-quran-group">
                      <AzkarSectionTitle testID="duas-quran-heading" title={t('duas.home.quranHeading')} />
                      {groups.quran.map((tile) => (
                        <IndexCard
                          accessibilityLabel={t('common.a11yPair', { label: t('duas.home.quranTitle'), title: categoryCountText(tile.count, locale, t) })}
                          chevron
                          key={tile.id}
                          leading={null}
                          meta={categoryCountText(tile.count, locale, t)}
                          metaSize={12}
                          onPress={() => openTopic(tile.id)}
                          testID={`duas-categories-tile-${tile.id}`}
                          title={t('duas.home.quranTitle')}
                          titleSize={21}
                        />
                      ))}
                    </View>
                  ) : null}
                  {groups.hadithBooks.length > 0 ? (
                    <View style={{ gap: 12, marginTop: 8 }} testID="duas-hadith-books-group">
                      <AzkarSectionTitle testID="duas-hadith-books-heading" title={t('duas.home.hadithBooksHeading')} />
                      <DuaBookRail bleed={theme.size.gutterHome} items={groups.hadithBooks.map(bookItem)} />
                    </View>
                  ) : null}
                  {groups.topics.length > 0 ? (
                    <View style={{ gap: 12, marginTop: 8 }} testID="duas-topics-group">
                      <AzkarSectionTitle testID="duas-topics-heading" title={t('duas.home.topicsHeading')} />
                      <ViewModeSwitch mode={viewMode} onChange={setViewMode} testID="duas-view-switch" />
                      <ArchTileGrid
                        items={groups.topics}
                        keyOf={(tile) => tile.id}
                        mode={viewMode}
                        renderItem={(tile, index) => (
                          <ArchTile
                            accessibilityLabel={t('common.a11yPair', { label: tile.name, title: categoryCountText(tile.count, locale, t) })}
                            meta={categoryCountText(tile.count, locale, t)}
                            mode={viewMode}
                            number={index + 1}
                            onPress={() => openTopic(tile.id)}
                            testID={`duas-categories-tile-${tile.id}`}
                            title={tile.name}
                          />
                        )}
                      />
                    </View>
                  ) : null}
                </>
              ) : null}
            </View>
          </ContentColumn>
        </View>
      </ScrollView>
    </Screen>
  );
}
