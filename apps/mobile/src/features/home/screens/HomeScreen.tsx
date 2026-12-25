import { type Href, router, useFocusEffect } from 'expo-router';
import { setStatusBarStyle } from 'expo-status-bar';
import type { TFunction } from 'i18next';
import { useCallback, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';

import { openContentDb, useContentDb } from '@/core/db/content/open';
import { ContentColumn } from '@/core/layout/ContentColumn';
import { useScreenInsets } from '@/core/layout/useScreenInsets';
import { useSideClear } from '@/core/layout/useSideClear';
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
import { ContinueReadingSection } from '@/features/home/components/ContinueReadingSection';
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
import { PlayTogetherHomeSection } from '@/features/quiz-rooms/components/PlayTogetherHomeSection';
import { MuhasabaHomeSection } from '@/features/muhasaba/components/MuhasabaHomeSection';
import { useSeerahMenuCard } from '@/features/seerah/availability';
import { seerahHref } from '@/features/seerah/routes';
import { ayahOfTheDayIdForKey, localDateKey } from '@/features/home/data/ayah-of-the-day';
import { useRecentListenItems } from '@/features/home/data/recent-listen-items';
import { useDailyProgress } from '@/features/home/hooks/useDailyProgress';
import { type HomeWirdPreview, useMarkGoals } from '@/features/home/hooks/useMarkGoals';
import { wirdMarkMessage } from '@/features/khatma/mark-today';
import { useHomeHeroScroll } from '@/features/home/hooks/useHomeHeroScroll';
import { useHomeWird } from '@/features/home/hooks/useHomeWird';
import { useDailyGoals } from '@/features/daily-goals/hooks/useDailyGoals';
import { useSelectedAzkarItems } from '@/features/home/hooks/useSelectedAzkar';
import { HomeKhatmasCard } from '@/features/khatma/components/HomeKhatmasCard';
import { HomeWirdCard } from '@/features/khatma/components/HomeWirdCard';
import { khatmaName } from '@/features/khatma/khatma-name';
import { useChosenMushafKey } from '@/features/reader/mushaf-svg/useChosenMushafKey';
import { chapterDisplayName, getChapter } from '@/features/reader/data/chapters';
import { getVersesByIds } from '@/features/reader/data/verses';
import { useAzkarMenuPreview } from '@/features/menu/hooks/useAzkarMenuPreview';
import { useHijriDate } from '@/features/hijri/hooks/useHijriDate';
import { isHijriCalendarAvailable } from '@/features/hijri/data/hijri-date';
import { usePrayerLocation } from '@/features/salah/hooks';
import { useStaleContent } from '@/core/sync/useStaleContent';
import { ConfirmDialog, Screen, StaleContentBanner, type IconName, V2SectionHeader } from '@/shared/ui';

import { azkarTileIcon, duasTileIcon, hadithTileIcon, seerahTileIcon, sibhaTileIcon, surahsTileIcon } from '../art/home-v2-art';

/** A pending Home mark: one wird row, or every open goal from the mark-all button; `wird` is set when the wird is among them. */
type MarkPending = { mode: 'wird' | 'all'; keys: string[]; wird: HomeWirdPreview | null };

/** The confirm text: the wird's own text for a wird row, else the goals line, then what recording the wird does (the last one completes the khatma). */
function markMessage(pending: MarkPending, t: TFunction): string {
  if (pending.mode === 'wird' && pending.wird !== null) {
    return wirdMarkMessage(t, pending.wird);
  }
  const lines = [t('home.dailyProgress.markAllMessage')];
  if (pending.wird !== null) {
    lines.push(t(pending.wird.completesPlan ? 'khatma.details.markWirdLastMessage' : 'home.dailyProgress.markAllWird'));
  }
  return lines.join(' ');
}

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
 * Home (frame «HomeV3», ADR 0116, 0153; ADR 0034 §7). The prayer hero at the top, full-bleed, then the body: the stale notice,
 * the discover card, continue reading, today's progress (with «محاسبة اليوم» under it), continue Azkar, the wird, «العب مع الآخرين», the tiles, selected
 * Azkar, recent Azkar, and recent listens. Every Azkar block hides without Azkar content. The list scrolls under the tab
 * bar and the mini player, and its end clears both (`useTabContentBottom`).
 */
export function HomeScreen() {
  const { t } = useTranslation();
  const theme = useTheme();
  const locale = useLocale();
  const { ready } = useContentDb();
  // The chosen riwayah: the home cards show its text once it is on the device (ADR 0100), and Hafs otherwise.
  const chosenMushaf = useChosenMushafKey();
  const { heroAnimatedStyle, pastHero, scrollHandler, setHeroOverflow, setPastHeroAt } = useHomeHeroScroll();
  const heroHeight = useRef(0);
  const viewportHeight = useRef(0);
  const { top: topInset } = useScreenInsets();
  const bottom = useTabContentBottom();
  const listenHref = useListenHref();
  // The hero's sky runs under the tab rail and a landscape notch; only the content clears them.
  const sideClear = useSideClear();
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
  const { markAll, markGoal, previewWird } = useMarkGoals();
  // What the mark confirm names. Kept while the dialog closes, so its text does not change under it.
  const [markOpen, setMarkOpen] = useState(false);
  const [markPending, setMarkPending] = useState<MarkPending | null>(null);
  // The quiet notice that the content has not been checked for over seven days (spec §7, hop 3, item 6).
  const stale = useStaleContent();
  const selectedAzkar = useSelectedAzkarItems();
  const recentAzkar = useRecentAzkarItems(locale);
  // Stable, so the memoised hero row does not re-render for a new callback identity.
  const openSalah = useCallback(() => router.push('/salah' as Href), []);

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

  // A wird row asks about the wird alone; the mark-all button asks once for every open goal.
  const onMarkGoal = (key: string) => {
    if (key !== 'wird') {
      markGoal(key);
      return;
    }
    const wird = previewWird();
    if (wird !== null) {
      setMarkPending({ keys: ['wird'], mode: 'wird', wird });
      setMarkOpen(true);
    }
  };
  const onMarkAll = () => {
    const keys = progress.lines.filter((line) => !line.done).map((line) => line.key);
    setMarkPending({ keys, mode: 'all', wird: keys.includes('wird') ? previewWird() : null });
    setMarkOpen(true);
  };

  return (
    <Screen railInset={false} sideInsets={false} testID="screen-home" topInset={false}>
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
              style={{
                paddingEnd: theme.size.gutterHome + sideClear.paddingEnd,
                paddingStart: theme.size.gutterHome + sideClear.paddingStart,
              }}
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
              ...sideClear,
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
            {/* One point under the band above, which is solid there: two edges that only touch leave a line of the hero between them. */}
            <View
              pointerEvents="none"
              style={{ backgroundColor: theme.colors.surfacePage, bottom: 0, left: 0, position: 'absolute', right: 0, top: HERO_BODY_OVERLAP - 1 }}
            />
            <ContentColumn gutter={theme.size.gutterHome}>
              <View style={{ gap: theme.space[3] }} testID="home-body">
                <StaleContentBanner visible={stale} />
                <DiscoverHomeCard />
                <ContinueReadingSection />
                <DailyProgressCard
                  lines={progress.lines}
                  onMarkAll={onMarkAll}
                  onMarkGoal={onMarkGoal}
                  onOpenGoals={() => router.push('/daily-goals' as Href)}
                  percent={progress.percent}
                >
                  <MuhasabaHomeSection />
                </DailyProgressCard>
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
                  <View style={{ gap: theme.space[2] }}>
                  <V2SectionHeader size="lg" title={t('home.ayahOfTheDay.title')} />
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
                  </View>
                ) : null}
              </View>
            </ContentColumn>
          </View>
        </Animated.ScrollView>
      </View>
      <ConfirmDialog
        cancelLabel={t('common.cancel')}
        confirmLabel={markPending?.mode === 'wird' ? t('khatma.details.markWirdConfirm') : t('home.dailyProgress.markAll')}
        message={markPending === null ? '' : markMessage(markPending, t)}
        onCancel={() => setMarkOpen(false)}
        onConfirm={() => {
          setMarkOpen(false);
          if (markPending !== null) {
            markAll(markPending.keys);
          }
        }}
        testID="home-mark-goals-dialog"
        title={markPending?.mode === 'wird' ? t('khatma.details.markWirdTitle') : t('home.dailyProgress.markAllTitle')}
        visible={markOpen}
      />
    </Screen>
  );
}
