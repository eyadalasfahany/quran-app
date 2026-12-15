import { type Href, router } from 'expo-router';
import { useCallback, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';

import { openContentDb, useContentDb } from '@/core/db/content/open';
import { ContentColumn } from '@/core/layout/ContentColumn';
import { tabDestinations, type Destination, useTabContentBottom } from '@/core/layout';
import { formatNumber, useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { useAzkarAvailable, useRecentAzkarItems } from '@/features/azkar/data';
import { azkarHref } from '@/features/azkar/routes';
import { useHadithHomeEntry } from '@/features/hadith/availability';
import { hadithHref } from '@/features/hadith/routes';
import { useDuasAvailable } from '@/features/duas/data/hooks';
import { duasHref } from '@/features/duas/routes';
import { pause } from '@/features/audio/player';
import { isStartingFor, listenMatch, useStartState } from '@/features/audio/hooks/useIsStarting';
import { usePlayerStore } from '@/features/audio/playerStore';
import { playRecentListen } from '@/features/audio/reciter-playback';
import { DiscoverHomeCard } from '@/features/discover/components/DiscoverHomeCard';
import { ContinueAzkarHomeCard } from '@/features/home/components/ContinueAzkarHomeCard';
import { ContinueReadingCard } from '@/features/home/components/ContinueReadingCard';
import { ContinueReadingSkeleton } from '@/features/home/components/ContinueReadingSkeleton';
import { DailyProgressCard } from '@/features/home/components/DailyProgressCard';
import { HERO_BODY_OVERLAP, HomeHero } from '@/features/home/components/HomeHero';
import { HomeAyahOfTheDay } from '@/features/home/components/HomeAyahOfTheDay';
import { HomeHeroNextPrayer } from '@/features/home/components/HomeHeroNextPrayer';
import { HomeHeroSection } from '@/features/home/components/HomeHeroSection';
import { HomePrayerTimeline } from '@/features/home/components/HomePrayerTimeline';
import { HomeSunPath } from '@/features/home/components/HomeSunPath';
import { HomeTileRow, type HomeTileItem } from '@/features/home/components/HomeTileRow';
import { RecentAzkarSection } from '@/features/home/components/RecentAzkarSection';
import { RecentListensSection } from '@/features/home/components/RecentListensSection';
import { SelectedAzkarSection } from '@/features/home/components/SelectedAzkarSection';
import { ayahOfTheDayIdForKey, localDateKey } from '@/features/home/data/ayah-of-the-day';
import { useRecentListenItems } from '@/features/home/data/recent-listen-items';
import { useDailyProgress } from '@/features/home/hooks/useDailyProgress';
import { useHomeHeroScroll } from '@/features/home/hooks/useHomeHeroScroll';
import { useHomeWird } from '@/features/home/hooks/useHomeWird';
import { useDailyGoals } from '@/features/daily-goals/hooks/useDailyGoals';
import { useSelectedAzkarItems } from '@/features/home/hooks/useSelectedAzkar';
import { HomeWirdCard } from '@/features/khatma/components/HomeWirdCard';
import { useLastReadVerseKey } from '@/features/reader/anchor/useLastReadVerseKey';
import { chapterDisplayName, getChapter } from '@/features/reader/data/chapters';
import { getVerseByKey, getVersesByIds } from '@/features/reader/data/verses';
import { useAzkarMenuPreview } from '@/features/menu/hooks/useAzkarMenuPreview';
import { useHijriDate } from '@/features/hijri/hooks/useHijriDate';
import { isHijriCalendarAvailable } from '@/features/hijri/data/hijri-date';
import { usePrayerLocation } from '@/features/salah/hooks';
import { useStaleContent } from '@/core/sync/useStaleContent';
import { Screen, SkeletonGroup, StaleContentBanner, type IconName } from '@/shared/ui';

// Home's tiles open the tabs they name. Only shipped features get a tile (ADR 0017).
function tabHref(name: Destination['name']): Href {
  const destination = tabDestinations.find((item) => item.name === name);
  if (destination === undefined) {
    throw new Error(`Unknown tab ${name}`);
  }
  return destination.href;
}

const SURAHS_ICON: IconName = { ios: 'list.bullet', android: 'format_list_bulleted' };
const SAVED_ICON: IconName = { ios: 'bookmark', android: 'bookmark' };
const RECITERS_ICON: IconName = { ios: 'headphones', android: 'headphones' };
const AZKAR_ICON: IconName = { ios: 'circle.dotted', android: 'scatter_plot' };
const DUAS_ICON: IconName = { ios: 'hands.sparkles', android: 'volunteer_activism' };
const HADITH_ICON: IconName = { ios: 'quote.opening', android: 'format_quote' };
const SIBHA_ICON: IconName = { ios: 'circle.circle', android: 'adjust' };
// The mushaf has 114 surahs; the tile's subtitle counts them in the locale's numerals.
const SURAH_COUNT = 114;

/**
 * Home (frame «HomeV2», ADR 0116; ADR 0034 §7). The prayer hero at the top, full-bleed, then the body: the stale notice,
 * the discover card, continue reading, today's progress (with continue Azkar under it), the wird, the tiles, selected
 * Azkar, recent Azkar, and recent listens. Every Azkar block hides without Azkar content. The list scrolls under the tab
 * bar and the mini player, and its end clears both (`useTabContentBottom`).
 */
export function HomeScreen() {
  const { t } = useTranslation();
  const theme = useTheme();
  const locale = useLocale();
  const { ready } = useContentDb();
  const lastReadVerseKey = useLastReadVerseKey();
  const { heroAnimatedStyle, scrollHandler, scrollY } = useHomeHeroScroll();
  const bottom = useTabContentBottom();
  const recentItems = useRecentListenItems(2);
  // A recent listen is playing when the player holds its reciter and surah and is playing or loading it.
  const playerActive = usePlayerStore((state) => state.status === 'playing' || state.status === 'loading');
  const playerReciterId = usePlayerStore((state) => state.reciterId);
  const playerChapterId = usePlayerStore((state) => state.chapterId);
  const startState = useStartState();
  // The Azkar blocks show only once Azkar content is installed (ADR 0017, ADR 0031 §10).
  const azkarAvailable = useAzkarAvailable();
  const duasAvailable = useDuasAvailable();
  // The Hadith tile shows once one collection is installed (plan decision 10; the Menu card also shows for the catalogue).
  const hadithEntry = useHadithHomeEntry();
  const homeWird = useHomeWird();
  const { goals } = useDailyGoals();
  const { cityName } = usePrayerLocation();
  const continueAzkar = useAzkarMenuPreview().resume;
  const progress = useDailyProgress();
  // The quiet notice that the content has not been checked for over seven days (spec §7, hop 3, item 6).
  const stale = useStaleContent();
  const selectedAzkar = useSelectedAzkarItems();
  const recentAzkar = useRecentAzkarItems(locale);
  // Stable, so the memoised hero row does not re-render for a new callback identity.
  const openSalah = useCallback(() => router.push('/salah' as Href), []);

  const continueReading = useMemo(() => {
    if (!ready) {
      return undefined;
    }
    try {
      const executor = openContentDb().executor;
      const verse = getVerseByKey(executor, lastReadVerseKey);
      const chapter = verse === undefined ? undefined : getChapter(executor, verse.chapterId);
      if (verse === undefined || chapter === undefined) {
        return undefined;
      }
      return { chapter, verse };
    } catch {
      return undefined;
    }
  }, [lastReadVerseKey, ready]);

  // The day's ayah. The key changes at local midnight, so the lookup is recomputed for the new day on the next render.
  const dayKey = localDateKey(new Date());
  const ayahOfTheDay = useMemo(() => {
    if (!ready) {
      return undefined;
    }
    try {
      const executor = openContentDb().executor;
      const verse = getVersesByIds(executor, [ayahOfTheDayIdForKey(dayKey)])[0];
      const chapter = verse === undefined ? undefined : getChapter(executor, verse.chapterId);
      if (verse === undefined || chapter === undefined) {
        return undefined;
      }
      return { chapter, verse };
    } catch {
      return undefined;
    }
  }, [dayKey, ready]);

  const tiles: HomeTileItem[] = [
    {
      icon: SURAHS_ICON,
      key: 'surahs',
      label: t('home.tiles.surahs'),
      onPress: () => router.navigate(tabHref('(mushaf)')),
      subtitle: t('home.tiles.sub.surahs', { total: formatNumber(SURAH_COUNT, locale) }),
    },
    ...(hadithEntry.tile
      ? [
          {
            icon: HADITH_ICON,
            key: 'hadith',
            label: t('hadith.home.tile'),
            onPress: () => router.push(hadithHref.home),
            subtitle: t('home.tiles.sub.hadith'),
          },
        ]
      : []),
    ...(azkarAvailable
      ? [
          {
            icon: AZKAR_ICON,
            key: 'azkar',
            label: t('home.tiles.azkar'),
            onPress: () => router.push(azkarHref.home),
            subtitle: t('home.tiles.sub.azkar'),
          },
        ]
      : []),
    ...(duasAvailable
      ? [{ icon: DUAS_ICON, key: 'duas', label: t('home.tiles.duas'), onPress: () => router.push(duasHref.home), subtitle: t('home.tiles.sub.duas') }]
      : []),
    // Misbaha has no religious content, so its tile does not wait for Azkar content.
    {
      icon: SIBHA_ICON,
      key: 'sibha',
      label: t('home.tiles.misbaha'),
      onPress: () => router.push('/sibha' as Href),
      subtitle: t('home.tiles.sub.misbaha'),
    },
    {
      icon: SAVED_ICON,
      key: 'saved',
      label: t('home.tiles.saved'),
      onPress: () => router.navigate(tabHref('(my-quran)')),
      subtitle: t('home.tiles.sub.saved'),
    },
    {
      icon: RECITERS_ICON,
      key: 'reciters',
      label: t('home.tiles.reciters'),
      onPress: () => router.navigate(tabHref('(listen)')),
      subtitle: t('home.tiles.sub.reciters'),
    },
  ];

  // The Hijri date (ADR 0048): today's date with the user's adjustment. It sits in the hero's place line when the
  // platform has a calendar, after the city.
  const hijriDate = useHijriDate();
  const hijriAvailable = isHijriCalendarAvailable();
  const cityLabel = cityName ? (locale === 'ar' ? cityName.ar : cityName.en) : undefined;
  const placeLine = [cityLabel, hijriAvailable ? hijriDate : undefined].filter(Boolean).join(' · ');


  return (
    <Screen testID="screen-home">
      <View style={{ flex: 1 }} testID="home-parallax">
        <Animated.ScrollView
          contentContainerStyle={{ flexGrow: 1 }}
          onScroll={scrollHandler}
          scrollEventThrottle={16}
          showsVerticalScrollIndicator={false}
          style={{ flex: 1 }}
          testID="home-scroll"
        >
          {/* Pinned behind the cards: the scroll is cancelled in heroAnimatedStyle, so the later body sheet slides over it. */}
          <Animated.View pointerEvents="box-none" style={heroAnimatedStyle} testID="home-hero-pin">
            <HomeHero greeting={t('home.greeting')} onSearch={() => router.push('/search')} placeLine={placeLine || undefined}>
              <HomeHeroSection glass padded testID="home-hero-section-next">
                <HomeHeroNextPrayer onPress={openSalah} />
              </HomeHeroSection>
              <HomeHeroSection testID="home-hero-section-sun">
                <HomeSunPath scrollY={scrollY} />
              </HomeHeroSection>
              <HomeHeroSection testID="home-hero-section-timeline">
                <HomePrayerTimeline />
              </HomeHeroSection>
            </HomeHero>
          </Animated.View>
          <View
            style={{
              flexGrow: 1,
              marginTop: -HERO_BODY_OVERLAP,
              paddingBottom: bottom + theme.space[4],
              zIndex: 1,
            }}
            testID="home-body-sheet"
          >
            {/* Frame «HomeV2»: the first cards sit on the hero's fade, so the band they overlap fades in and moves with
                them; solid page colour below hides the pinned hero. */}
            <View
              pointerEvents="none"
              style={{
                backgroundImage: `linear-gradient(180deg, transparent 0%, ${theme.colors.surfacePage} 55%, ${theme.colors.surfacePage} 100%)`,
                height: HERO_BODY_OVERLAP,
                left: 0,
                position: 'absolute',
                right: 0,
                top: 0,
              }}
            />
            <View
              pointerEvents="none"
              style={{ backgroundColor: theme.colors.surfacePage, bottom: 0, left: 0, position: 'absolute', right: 0, top: HERO_BODY_OVERLAP }}
            />
            <ContentColumn gutter={theme.size.gutterHome}>
              <View style={{ gap: theme.space[3] }} testID="home-body">
                <StaleContentBanner visible={stale} />
                <DiscoverHomeCard />
                {!ready ? (
                  <SkeletonGroup testID="home-continue-loading">
                    <ContinueReadingSkeleton testID="home-continue-reading-skeleton" />
                  </SkeletonGroup>
                ) : null}
                {continueReading ? (
                  <ContinueReadingCard
                    ayah={continueReading.verse.verseNumber}
                    juz={continueReading.verse.juz}
                    onPress={() => router.push(`/read/${continueReading.verse.verseKey}?place=1` as Href)}
                    page={continueReading.verse.page}
                    surahName={chapterDisplayName(continueReading.chapter, locale)}
                  />
                ) : null}
                <DailyProgressCard
                  lines={progress.lines}
                  onOpenGoals={() => router.push('/daily-goals' as Href)}
                  percent={progress.percent}
                >
                  {azkarAvailable && continueAzkar ? (
                    <ContinueAzkarHomeCard
                      onPress={() => router.push(continueAzkar.href)}
                      resume={{
                        caption: continueAzkar.caption,
                        preview: continueAzkar.preview,
                        progress: continueAzkar.progress ?? 0,
                        title: continueAzkar.title,
                      }}
                    />
                  ) : null}
                </DailyProgressCard>
                {/* The wird card shows only while the wird is not a tracked goal; a tracked wird is the progress row. */}
                {homeWird && !goals.wird ? (
                  <HomeWirdCard
                    dayIndex={homeWird.dayIndex}
                    durationDays={homeWird.durationDays}
                    onPress={() => router.push('/khatma' as Href)}
                    pagesRead={homeWird.pagesRead}
                    pagesTotal={homeWird.pagesTotal}
                  />
                ) : null}
                <HomeTileRow tiles={tiles} />
                <SelectedAzkarSection
                  items={selectedAzkar}
                  onOpen={(id) => router.push(azkarHref.category(id))}
                  onSeeAll={() => router.push(azkarHref.home)}
                />
                {azkarAvailable ? <RecentAzkarSection items={recentAzkar} onOpen={(href) => router.push(href)} /> : null}
                <RecentListensSection
                  heading={t('home.recent.heading')}
                  loading={!ready}
                  items={recentItems.map((item) => {
                    const playing =
                      playerActive && playerReciterId === item.listen.reciterResourceId && playerChapterId === item.listen.chapterId;
                    const starting = isStartingFor(startState, listenMatch(item.listen.reciterResourceId, item.listen.chapterId));
                    return {
                      key: item.key,
                      letter: item.letter,
                      name: item.name,
                      onPlay: () => {
                        if (playing) {
                          pause();
                          return;
                        }
                        void playRecentListen(item.listen, item.installed);
                      },
                      playLabel: playing || starting ? t('player.pause') : item.playLabel,
                      playing,
                      starting,
                      subtitle: item.subtitle,
                    };
                  })}
                />
                {ayahOfTheDay ? (
                  <HomeAyahOfTheDay
                    onOpen={() => router.push(`/read/${ayahOfTheDay.verse.verseKey}?place=1` as Href)}
                    surahName={chapterDisplayName(ayahOfTheDay.chapter, locale)}
                    verse={ayahOfTheDay.verse}
                  />
                ) : null}
              </View>
            </ContentColumn>
          </View>
        </Animated.ScrollView>
      </View>
    </Screen>
  );
}
