import { type Href, router, useFocusEffect } from 'expo-router';
import { setStatusBarStyle } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useCallback, useMemo, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';

import { openContentDb, useContentDb } from '@/core/db/content/open';
import { ContentColumn } from '@/core/layout/ContentColumn';
import { useTabRailSideInset } from '@/core/layout/TabRailContext';
import { tabDestinations, type Destination, useListenHref, useTabContentBottom } from '@/core/layout';
import { formatNumber, useLocale } from '@/core/i18n';
import { useResolvedTheme, useTheme } from '@/core/theme';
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
import { HomeRiwayahVerse } from '@/features/home/components/HomeRiwayahVerse';
import { HomeHeroNextPrayer } from '@/features/home/components/HomeHeroNextPrayer';
import { HomeHeroSection } from '@/features/home/components/HomeHeroSection';
import { HomePrayerTimeline } from '@/features/home/components/HomePrayerTimeline';
import { HomeSunPath } from '@/features/home/components/HomeSunPath';
import { HomeTileRow, type HomeTileItem } from '@/features/home/components/HomeTileRow';
import { RecentAzkarSection } from '@/features/home/components/RecentAzkarSection';
import { RecentListensSection } from '@/features/home/components/RecentListensSection';
import { SelectedAzkarSection } from '@/features/home/components/SelectedAzkarSection';
import { StreakChip } from '@/features/rewards/components/StreakChip';
import { PlayTogetherHomeSection } from '@/features/quiz-rooms/components/PlayTogetherHomeSection';
import { useSeerahMenuCard } from '@/features/seerah/availability';
import { seerahHref } from '@/features/seerah/routes';
import { ayahOfTheDayIdForKey, localDateKey } from '@/features/home/data/ayah-of-the-day';
import { useRecentListenItems } from '@/features/home/data/recent-listen-items';
import { useDailyProgress } from '@/features/home/hooks/useDailyProgress';
import { useHomeHeroScroll } from '@/features/home/hooks/useHomeHeroScroll';
import { useHomeWird } from '@/features/home/hooks/useHomeWird';
import { useDailyGoals } from '@/features/daily-goals/hooks/useDailyGoals';
import { useSelectedAzkarItems } from '@/features/home/hooks/useSelectedAzkar';
import { HomeKhatmasCard } from '@/features/khatma/components/HomeKhatmasCard';
import { HomeWirdCard } from '@/features/khatma/components/HomeWirdCard';
import { khatmaName } from '@/features/khatma/khatma-name';
import { useLastReadVerseKey } from '@/features/reader/anchor/useLastReadVerseKey';
import { useChosenMushafKey } from '@/features/reader/mushaf-svg/useChosenMushafKey';
import { chapterDisplayName, getChapter } from '@/features/reader/data/chapters';
import { getVerseByKey, getVersesByIds } from '@/features/reader/data/verses';
import { useAzkarMenuPreview } from '@/features/menu/hooks/useAzkarMenuPreview';
import { useHijriDate } from '@/features/hijri/hooks/useHijriDate';
import { isHijriCalendarAvailable } from '@/features/hijri/data/hijri-date';
import { usePrayerLocation } from '@/features/salah/hooks';
import { useStaleContent } from '@/core/sync/useStaleContent';
import { Screen, SkeletonGroup, StaleContentBanner, type IconName } from '@/shared/ui';

import { azkarTileIcon, duasTileIcon, hadithTileIcon, seerahTileIcon, sibhaTileIcon, surahsTileIcon } from '../art/home-v2-art';

// Home's tiles open the tabs they name. Only shipped features get a tile (ADR 0017).
function tabHref(name: Destination['name']): Href {
  const destination = tabDestinations.find((item) => item.name === name);
  if (destination === undefined) {
    throw new Error(`Unknown tab ${name}`);
  }
  return destination.href;
}

// The frame's own icons (HomeV2) for the tiles it draws; Saved and Reciters, not in the frame, keep symbols.
const SURAHS_ICON = { xml: surahsTileIcon };
const SAVED_ICON: IconName = { ios: 'bookmark', android: 'bookmark' };
const RECITERS_ICON: IconName = { ios: 'headphones', android: 'headphones' };
const AZKAR_ICON = { xml: azkarTileIcon };
const DUAS_ICON = { xml: duasTileIcon };
const HADITH_ICON = { xml: hadithTileIcon };
const SIBHA_ICON = { xml: sibhaTileIcon };
const SEERAH_ICON = { xml: seerahTileIcon };

/**
 * Home (frame «HomeV2», ADR 0116; ADR 0034 §7). The prayer hero at the top, full-bleed, then the body: the stale notice,
 * the discover card, continue reading, today's progress (with continue Azkar under it), the wird, «العب مع الآخرين», the tiles, selected
 * Azkar, recent Azkar, and recent listens. Every Azkar block hides without Azkar content. The list scrolls under the tab
 * bar and the mini player, and its end clears both (`useTabContentBottom`).
 */
export function HomeScreen() {
  const { t } = useTranslation();
  const theme = useTheme();
  const locale = useLocale();
  const { ready } = useContentDb();
  const lastReadVerseKey = useLastReadVerseKey();
  // The chosen riwayah: the home cards show its text once it is on the device (ADR 0100), and Hafs otherwise.
  const chosenMushaf = useChosenMushafKey();
  const { heroAnimatedStyle, pastHero, scrollHandler, setHeroOverflow, setPastHeroAt } = useHomeHeroScroll();
  const heroHeight = useRef(0);
  const viewportHeight = useRef(0);
  const { top: topInset } = useSafeAreaInsets();
  const bottom = useTabContentBottom();
  const listenHref = useListenHref();
  // The hero's sky runs under the tab rail; only the content clears it.
  const railSide = useTabRailSideInset();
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

  // The Seerah tile shows when the Menu's Seerah card does (the pack is installed or in the catalogue).
  const seerahTile = useSeerahMenuCard();
  const tiles: HomeTileItem[] = [
    {
      icon: SURAHS_ICON,
      key: 'surahs',
      label: t('home.tiles.surahs'),
      subtitle: t('home.tiles.surahsCount', { count: formatNumber(114, locale) }),
      onPress: () => router.navigate(tabHref('(mushaf)')),
    },
    ...(hadithEntry.tile
      ? [
          {
            icon: HADITH_ICON,
            key: 'hadith',
            label: t('hadith.home.tile'),
            onPress: () => router.push(hadithHref.home),
          },
        ]
      : []),
    ...(azkarAvailable
      ? [
          {
            icon: AZKAR_ICON,
            key: 'azkar',
            label: t('home.tiles.azkar'),
            subtitle: t('home.tiles.azkarSubtitle'),
            onPress: () => router.push(azkarHref.home),
          },
        ]
      : []),
    ...(duasAvailable
      ? [{ icon: DUAS_ICON, key: 'duas', label: t('home.tiles.duas'), subtitle: t('home.tiles.duasSubtitle'), onPress: () => router.push(duasHref.home) }]
      : []),
    // Misbaha has no religious content, so its tile does not wait for Azkar content.
    ...(seerahTile
      ? [
          {
            icon: SEERAH_ICON,
            key: 'seerah',
            label: t('home.tiles.seerah'),
            subtitle: t('home.tiles.seerahSubtitle'),
            onPress: () => router.push(seerahHref.home),
          },
        ]
      : []),
    {
      icon: SIBHA_ICON,
      key: 'sibha',
      label: t('home.tiles.misbaha'),
      subtitle: t('home.tiles.misbahaSubtitle'),
      onPress: () => router.push('/sibha' as Href),
    },
    {
      icon: SAVED_ICON,
      key: 'saved',
      label: t('home.tiles.saved'),
      onPress: () => router.navigate(tabHref('(my-quran)')),
    },
    {
      icon: RECITERS_ICON,
      key: 'reciters',
      label: t('home.tiles.reciters'),
      onPress: () => router.navigate(listenHref),
    },
  ];

  // The Hijri date (ADR 0048): today's date with the user's adjustment. It sits in the hero's place line when the
  // platform has a calendar, after the city.
  const hijriDate = useHijriDate();
  const hijriAvailable = isHijriCalendarAvailable();
  const cityLabel = cityName ? (locale === 'ar' ? cityName.ar : cityName.en) : undefined;
  const placeLine = [cityLabel, hijriAvailable ? hijriDate : undefined].filter(Boolean).join(' · ');


  // The hero runs under the status bar (it pads the top inset itself), so the clock is light on its green while Home is
  // in front, and back to the theme's style when another screen is.
  const themeName = useResolvedTheme();
  // Once the cards have scrolled up under the status bar, the clock follows the theme again.
  const themeBarStyle = themeName === 'dark' ? 'light' : 'dark';
  useFocusEffect(
    useCallback(() => {
      setStatusBarStyle(pastHero ? themeBarStyle : 'light', true);
      return () => setStatusBarStyle(themeBarStyle, true);
    }, [pastHero, themeBarStyle]),
  );

  return (
    <Screen railInset={false} testID="screen-home" topInset={false}>
      <View style={{ flex: 1 }} testID="home-parallax">
        <Animated.ScrollView
          contentContainerStyle={{ flexGrow: 1 }}
          onLayout={(event) => {
            viewportHeight.current = event.nativeEvent.layout.height;
            setHeroOverflow(heroHeight.current - viewportHeight.current);
          }}
          onScroll={scrollHandler}
          scrollEventThrottle={16}
          scrollsToTop={false}
          showsVerticalScrollIndicator={false}
          style={{ flex: 1 }}
          testID="home-scroll"
        >
          {/* Pinned behind the cards: the scroll is cancelled in heroAnimatedStyle, so the later body sheet slides over it. */}
          <Animated.View
            onLayout={(event) => {
              heroHeight.current = event.nativeEvent.layout.height;
              setPastHeroAt(heroHeight.current - HERO_BODY_OVERLAP - topInset);
              setHeroOverflow(heroHeight.current - viewportHeight.current);
            }}
            pointerEvents="box-none"
            style={heroAnimatedStyle}
            testID="home-hero-pin"
          >
            <HomeHero
              greeting={t('home.greeting')}
              onSearch={() => router.push('/search')}
              placeLine={placeLine || undefined}
              style={{ paddingStart: theme.size.gutterHome + railSide }}
            >
              <HomeHeroSection testID="home-hero-section-next">
                <HomeHeroNextPrayer onPress={openSalah} />
              </HomeHeroSection>
              <HomeHeroSection testID="home-hero-section-sun">
                <HomeSunPath />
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
              paddingStart: railSide,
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
                  <HomeRiwayahVerse ayah={continueReading.verse.verseNumber} shown={chosenMushaf} surah={continueReading.verse.chapterId}>
                    {(riwayah) => (
                      <ContinueReadingCard
                        ayah={continueReading.verse.verseNumber}
                        ayahLabel={riwayah?.numberLabel}
                        face={riwayah?.face}
                        juz={continueReading.verse.juz}
                        onPress={() => router.push(`/read/${continueReading.verse.verseKey}?place=1` as Href)}
                        page={continueReading.verse.page}
                        surahName={chapterDisplayName(continueReading.chapter, locale)}
                        streak={<StreakChip />}
                        text={riwayah === null ? continueReading.verse.textUthmani : riwayah.plainText}
                      />
                    )}
                  </HomeRiwayahVerse>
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
                {/* Several khatmas get their own card even when the wird is a tracked goal: the progress row shows one. */}
                {homeWird && homeWird.startedCount > 1 ? (
                  <HomeKhatmasCard
                    name={khatmaName(homeWird, t, locale)}
                    onOpen={() => router.push(`/khatma/${homeWird.planId}` as Href)}
                    onSeeAll={() => router.push('/khatma' as Href)}
                    wird={homeWird}
                  />
                ) : homeWird && !goals.wird ? (
                  // A single khatma: the wird card shows only while the wird is not a tracked goal.
                  <HomeWirdCard
                    dayIndex={homeWird.dayIndex}
                    durationDays={homeWird.durationDays}
                    onPress={() => router.push('/khatma' as Href)}
                    pagesRead={homeWird.pagesRead}
                    pagesTotal={homeWird.pagesTotal}
                  />
                ) : null}
                <PlayTogetherHomeSection />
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
                  <HomeRiwayahVerse ayah={ayahOfTheDay.verse.verseNumber} shown={chosenMushaf} surah={ayahOfTheDay.verse.chapterId}>
                    {(riwayah) => (
                      <HomeAyahOfTheDay
                        onOpen={() => router.push(`/read/${ayahOfTheDay.verse.verseKey}?place=1` as Href)}
                        riwayah={riwayah}
                        surahName={chapterDisplayName(ayahOfTheDay.chapter, locale)}
                        verse={ayahOfTheDay.verse}
                      />
                    )}
                  </HomeRiwayahVerse>
                ) : null}
              </View>
            </ContentColumn>
          </View>
        </Animated.ScrollView>
      </View>
    </Screen>
  );
}
