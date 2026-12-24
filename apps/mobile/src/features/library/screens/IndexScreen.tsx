import { FlashList, type FlashListRef } from '@shopify/flash-list';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { type Href, router } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View, type ViewStyle } from 'react-native';

import { openContentDb, useContentDb } from '@/core/db/content/open';
import { formatNumber, useLocale } from '@/core/i18n';
import { CONTENT_COLUMN_MAX_WIDTH, ContentColumn, useTabContentBottom } from '@/core/layout';
import { AyahJumpSheet } from '@/features/library/components/AyahJumpSheet';
import { IndexCard } from '@/features/library/components/IndexCard';
import { IndexHero } from '@/features/library/components/IndexHero';
import { IndexLastRead } from '@/features/library/components/IndexLastRead';
import { IndexSegment, type IndexSegmentKey } from '@/features/library/components/IndexSegment';
import { SurahCard } from '@/features/library/components/SurahCard';
import { SurahRowSkeleton } from '@/features/library/components/SurahRowSkeleton';
import { filterChapters, filterStarts } from '@/features/library/data/index-filter';
import { listHizbStarts, listJuzStarts, type HizbStart, type JuzStart } from '@/features/library/data/juz';
import { getChapter, listChapters, type ChapterRecord } from '@/features/reader/data/chapters';
import { getVerseByKey } from '@/features/reader/data/verses';
import { useLastReadVerseKey } from '@/features/reader/anchor/useLastReadVerseKey';
import { readHref } from '@/core/navigation/read-href';
import { useTabRailSideInset } from '@/core/layout/TabRailContext';
import { useTheme } from '@/core/theme';
import { KeyboardAvoider, Screen, SearchField, SkeletonGroup, UiText, V2PillButton } from '@/shared/ui';

type ContinueReading = { verseKey: string; chapter: ChapterRecord; ayah: number };

type IndexItem = { kind: 'surah'; chapter: ChapterRecord } | { kind: 'juz'; start: JuzStart } | { kind: 'hizb'; start: HizbStart };

const SKELETON_NAME_WIDTHS = ['34%', '28%', '40%', '30%', '24%', '36%', '32%', '26%', '38%', '30%'] as const;

/** The Mushaf index v2 (frame «IndexV2»): the calm hero with the last-read arch, a search pill beside the surah and ayah jump, السور/الأجزاء/الأحزاب, cards. */
export function IndexScreen({ testID = 'screen-index' }: { testID?: string }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const locale = useLocale();
  const { ready } = useContentDb();
  const lastReadVerseKey = useLastReadVerseKey();
  const bottom = useTabContentBottom();
  const [segment, setSegment] = useState<IndexSegmentKey>('surahs');
  const [query, setQuery] = useState('');
  const [jumping, setJumping] = useState(false);
  const listRef = useRef<FlashListRef<IndexItem>>(null);
  const [heroHeight, setHeroHeight] = useState(0);
  const insets = useSafeAreaInsets();
  const gutter = theme.size.gutterHome;
  // The scene runs under the tab rail; the rows, search and hero text clear it.
  const railSide = useTabRailSideInset();
  const railClear: ViewStyle = { paddingStart: railSide };
  const column: ViewStyle = { alignSelf: 'center', maxWidth: CONTENT_COLUMN_MAX_WIDTH, paddingHorizontal: gutter, width: '100%' };

  const { continueReading, chapters, juzStarts, hizbStarts } = useMemo(() => {
    const empty = { continueReading: undefined, chapters: [] as ChapterRecord[], juzStarts: [] as JuzStart[], hizbStarts: [] as HizbStart[] };
    if (!ready) return empty;
    let executor;
    try {
      executor = openContentDb().executor;
    } catch {
      return empty;
    }
    let continueReading: ContinueReading | undefined;
    const verse = getVerseByKey(executor, lastReadVerseKey);
    const chapter = verse === undefined ? undefined : getChapter(executor, verse.chapterId);
    if (verse !== undefined && chapter !== undefined) {
      continueReading = { verseKey: verse.verseKey, chapter, ayah: verse.verseNumber };
    }
    return { continueReading, chapters: listChapters(executor), juzStarts: listJuzStarts(executor), hizbStarts: listHizbStarts(executor) };
  }, [lastReadVerseKey, ready]);

  const rows = useMemo<IndexItem[]>(
    () =>
      segment === 'surahs'
        ? filterChapters(chapters, query).map((chapter) => ({ kind: 'surah' as const, chapter }))
        : segment === 'juz'
          ? filterStarts(juzStarts, query, (start) => start.juz).map((start) => ({ kind: 'juz' as const, start }))
          : filterStarts(hizbStarts, query, (start) => start.hizb).map((start) => ({ kind: 'hizb' as const, start })),
    [chapters, hizbStarts, juzStarts, query, segment],
  );

  const openVerse = useCallback((verseKey: string) => {
    router.push(readHref(verseKey));
  }, []);

  const renderItem = useCallback(
    ({ item }: { item: IndexItem }) => {
      if (item.kind === 'surah') {
        const { chapter } = item;
        return (
          <View style={railClear}>
          <View style={[column, { paddingBottom: 10 }]}>
            <SurahCard chapter={chapter} onPress={() => openVerse(`${chapter.id}:1`)} testID={`surah-row-${chapter.id}`} />
          </View>
          </View>
        );
      }
      const { start } = item;
      const juz = t('library.juz.title', { number: formatNumber(start.juz, locale) });
      const number = item.kind === 'hizb' ? item.start.hizb : start.juz;
      const title = item.kind === 'hizb' ? t('library.hizb.title', { number: formatNumber(number, locale) }) : juz;
      // A hizb names the juz it is in.
      const trailing = item.kind === 'hizb' ? juz : undefined;
      const meta = t('library.juz.startVerse', {
        ayah: formatNumber(start.verseNumber, locale),
        surah: locale === 'ar' ? start.chapterNameArabic : start.chapterNameSimple,
      });
      return (
        <View style={railClear}>
        <View style={[column, { paddingBottom: 10 }]}>
          <IndexCard
            accessibilityLabel={t('common.a11yPair', { label: title, title: trailing === undefined ? meta : `${trailing}، ${meta}` })}
            meta={meta}
            number={number}
            onPress={() => openVerse(start.verseKey)}
            testID={`${item.kind}-row-${number}`}
            title={title}
            trailing={trailing}
          />
        </View>
        </View>
      );
    },
    // column is rebuilt each render from the gutter, which does not change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [locale, openVerse, railSide, t],
  );

  const keyExtractor = useCallback((item: IndexItem) => (item.kind === 'surah' ? `surah-${item.chapter.id}` : item.kind === 'juz' ? `juz-${item.start.juz}` : `hizb-${item.start.hizb}`), []);

  // The search field moves to the top of the screen when typing starts, so its results show above the keyboard.
  const bringSearchUp = () => {
    listRef.current?.scrollToOffset({ animated: true, offset: Math.max(0, heroHeight - insets.top) });
  };

  const header = (
    <View>
      <View onLayout={(event) => setHeroHeight(event.nativeEvent.layout.height)}>
      <IndexHero
        caption={t('library.index.count', { n: formatNumber(114, locale) })}
        contentInsetStart={railSide}
        title={t('library.index.title')}
        lastRead={
          continueReading ? (
            <IndexLastRead
              ayah={continueReading.ayah}
              onContinue={() => router.push(`/read/${continueReading.verseKey}?place=1` as Href)}
              surahName={continueReading.chapter.nameArabic}
              totalAyahs={continueReading.chapter.versesCount}
            />
          ) : undefined
        }
      />
      </View>
      {/* ContentColumn also publishes the gutter for the floating notices (ADR 0085). */}
      <View style={railClear}>
      <ContentColumn gutter={gutter}>
        <View style={{ gap: 14, paddingBottom: 14 }}>
          <View style={{ alignItems: 'center', flexDirection: 'row', gap: theme.space[2] }}>
            <View style={{ flex: 1 }}>
              <SearchField onChangeText={setQuery} onFocus={bringSearchUp} onSubmit={() => undefined} placeholder={t('library.index.searchPlaceholder')} testID="index-search" value={query} />
            </View>
            <V2PillButton
              chevron="down"
              disabled={chapters.length === 0}
              label={t('library.jump.open')}
              onPress={() => setJumping(true)}
              testID="index-jump"
              tone="plain"
            />
          </View>
          <IndexSegment onChange={setSegment} testID="index-segment" value={segment} />
        </View>
      </ContentColumn>
      </View>
    </View>
  );

  return (
    <Screen railInset={false} testID={testID} topInset={false}>
      <KeyboardAvoider ios="none" style={{ flex: 1 }} testID="index-keyboard">
      <FlashList
        ref={listRef}
        automaticallyAdjustKeyboardInsets
        contentContainerStyle={{ paddingBottom: bottom }}
        data={rows}
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
        showsHorizontalScrollIndicator={false}
        showsVerticalScrollIndicator={false}
        keyExtractor={keyExtractor}
        ListEmptyComponent={
          ready ? (
            <View style={railClear}>
              <View style={column}>
                <UiText align="center" tone="muted" variant="subhead">
                  {t('library.index.noResults')}
                </UiText>
              </View>
            </View>
          ) : (
            <View style={railClear}>
              <View style={column}>
                <SkeletonGroup testID="index-loading">
                  {SKELETON_NAME_WIDTHS.map((width, index) => (
                    <SurahRowSkeleton key={`${width}-${index}`} nameWidth={width} />
                  ))}
                </SkeletonGroup>
              </View>
            </View>
          )
        }
        ListHeaderComponent={header}
        renderItem={renderItem}
        testID="index-list"
      />
      </KeyboardAvoider>
      {jumping ? (
        <AyahJumpSheet
          chapters={chapters}
          onClose={() => setJumping(false)}
          onPick={(verseKey) => {
            setJumping(false);
            router.push(`/read/${verseKey}?place=brief` as Href);
          }}
        />
      ) : null}
    </Screen>
  );
}
