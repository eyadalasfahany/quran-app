import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { I18nManager, Platform } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import '@/core/layout/hide-scroll-indicators';
import { installForegroundNotificationHandler } from '@/features/notifications/foreground';
import { syncDailyReminder } from '@/features/notifications/reminder-service';
import { syncZakatReminder } from '@/features/zakat/reminders/zakat-reminder-service';
import { registerReminderDeepLinks } from '@/features/notifications/reminder-deeplink';
import { useContentDbBootstrap } from '@/core/db/content/open';
import { useUserDb } from '@/core/db/user/open';
import { ensureDirection } from '@/core/i18n';
import { modalLikeScreenOptions, pushScreenOptions } from '@/core/layout/push-screen-options';
import { useContentSync } from '@/core/sync/use-content-sync';
import { useAutoMushafDownload } from '@/core/mushaf-pack/useAutoMushafDownload';
import { useMushafOfferTrigger } from '@/features/reader/mushaf-offer/useMushafOfferTrigger';
import { bundledFonts, ThemeProvider, themes, useResolvedTheme } from '@/core/theme';
import { useDownloadManagerStartup } from '@/features/audio/hooks/useDownloadManagerStartup';
import { useRestorePlayerSession } from '@/features/audio/hooks/useRestorePlayerSession';
import { useAzkarRemindersForeground } from '@/features/azkar/reminders/use-azkar-reminders-foreground';
import { resyncAzkarReminders } from '@/features/azkar/reminders/resync';
import { useKhatmaRemindersSync } from '@/features/khatma/reminders/use-khatma-reminders-sync';
import { DefaultBellsExactAlarmPrompt } from '@/features/salah/components/DefaultBellsExactAlarmPrompt';
import { usePrayerNotificationsSync } from '@/features/salah/hooks/usePrayerNotificationsSync';
import { runContentSyncThenSeerah } from '@/features/seerah/auto-install';
import { useReminderGoalsSync } from '@/features/reminders/hooks/useReminderGoalsSync';
import { usePlaybackReadingPlace } from '@/features/reader/anchor/usePlaybackReadingPlace';
import { sheetScreenOptions } from '@/features/reader/form-sheet';
import { DiscoverTourNavigator } from '@/features/discover/components/DiscoverTourNavigator';
import { ForceUpdateGate } from '@/features/app-update/components/ForceUpdateGate';
import { WhatsNewGate } from '@/features/whats-new/components/WhatsNewGate';
import { NewsSheetGate } from '@/features/news/components/NewsSheetGate';
import { useNewsSync } from '@/features/news/hooks/use-news-sync';
import { RewardsRuntime } from '@/features/rewards/components/RewardsRuntime';
import { RewardsIntroGate } from '@/features/rewards/components/RewardsIntroGate';
import { CelebrationGate } from '@/features/rewards/components/CelebrationGate';
import { useEveningReminderSync } from '@/features/rewards/reminder';
import { useDailyReports } from '@/features/usage-report/useDailyReports';
import { WidgetSnapshotSync } from '@/features/widgets/components/WidgetSnapshotSync';
import { seedTabIntrosForUpgrade } from '@/features/onboarding/tab-intro-state';
import { AnimatedSplashOverlay } from '@/shared/ui/AnimatedSplashOverlay';

// Upgrades: marks the tab intros seen before any route renders (ADR 0119 §5). A cold start from a deep link, a
// notification or a widget mounts the tabs without rendering app/index, so the seed cannot wait for that route.
// Idempotent and synchronous (MMKV), so it is safe at module scope.
seedTabIntrosForUpgrade();

void SplashScreen.preventAutoHideAsync();

// Sheets are transparent modals. A modal that is the first native-stack screen
// is drawn as a card, so the tabs stay underneath every sheet.
export const unstable_settings = {
  anchor: '(main)',
};

// A direction mismatch reloads before paint, so the splash stays up.
const directionCheck = ensureDirection();

// Reminders that arrive while the app is open must show a pop-up too (installed once, before first render).
installForegroundNotificationHandler();

export default function RootLayout() {
  const themeName = useResolvedTheme();
  const reduceMotion = useReducedMotion() ?? false;
  const pushOptions = pushScreenOptions({ isRTL: I18nManager.isRTL, platform: Platform.OS, reduceMotion });
  const modalLikeOptions = modalLikeScreenOptions({ platform: Platform.OS, reduceMotion });
  const [loaded, error] = useFonts(bundledFonts);
  const [directionReady, setDirectionReady] = useState(directionCheck.ready);
  const [splashFinished, setSplashFinished] = useState(false);
  const content = useContentDbBootstrap();
  const user = useUserDb();
  // The Seerah pack installs after each sync run settles (ADR 0097); core/sync does not import the feature.
  useContentSync(runContentSyncThenSeerah);
  useAutoMushafDownload();
  useMushafOfferTrigger();
  usePlaybackReadingPlace(content.ready);
  useRestorePlayerSession(content.ready);
  useDownloadManagerStartup(content.ready && user.ready);
  // A font that fails to load falls back to the system font rather than holding the splash.
  // A database error is logged and the reader deals with an empty database later.
  const ready =
    (loaded || error !== null) &&
    directionReady &&
    (content.ready || content.error !== null) &&
    (user.ready || user.error !== null);
  // Re-plans the Azkar reminders when the day, the time zone or the location changed while the app was away.
  useAzkarRemindersForeground(ready);
  // Re-plans the prayer notifications on launch, on foreground and on a location change (ADR 0030 §3).
  usePrayerNotificationsSync(ready);
  // Re-plans the Friday Surat al-Kahf and misbaha reminders on launch and on a day, zone or location change (ADR 0034).
  useReminderGoalsSync(ready);
  // Re-plans the khatma reminders on launch and on a day, zone or location change, and shares the Azkar slots (ADR 0130).
  useKhatmaRemindersSync(ready);
  useNewsSync(ready);
  // Re-plans the evening reading reminder on launch, on foreground and when the day's reading changes (rewards.md §5.5).
  useEveningReminderSync(ready);
  // Sends the finished days' usage reports in the background (ADR 0137). Renders nothing.
  useDailyReports(ready);

  useEffect(() => {
    if (directionCheck.ready) {
      return;
    }
    // Resolves false only when the reload failed: show the app in the current direction.
    void directionCheck.reload.then((reloading) => {
      if (!reloading) {
        setDirectionReady(true);
      }
    });
  }, []);

  useEffect(() => {
    if (content.error) {
      console.error(content.error);
    }
  }, [content.error]);

  useEffect(() => {
    if (user.error) {
      console.error(user.error);
    }
  }, [user.error]);

  useEffect(() => {
    if (ready && splashFinished) {
      void syncDailyReminder();
      void syncZakatReminder();
      void resyncAzkarReminders();
      registerReminderDeepLinks();
    }
  }, [ready, splashFinished]);

  const finishSplash = useCallback(() => {
    setSplashFinished(true);
  }, []);

  return (
    <ThemeProvider name={themeName}>
      {/* Keeps the home-screen widgets' snapshot current (ADR 0035 §4). Renders nothing. */}
      <WidgetSnapshotSync enabled={ready} />
      {/* Runs the rewards state (docs/plans/rewards.md). Renders nothing. */}
      <RewardsRuntime enabled={ready} />
      {!splashFinished && <AnimatedSplashOverlay appReady={ready} onFinished={finishSplash} />}
      {ready && splashFinished && <StatusBar style={themeName === 'dark' ? 'light' : 'dark'} />}
      {/* Opens each Discover tour step's screen (ADR 0053). Renders nothing. */}
      {ready && splashFinished && <DiscoverTourNavigator />}
      {ready && splashFinished && (
      <Stack
        screenOptions={{ headerShown: false, contentStyle: { backgroundColor: themes[themeName].colors.surface } }}
      >
        <Stack.Screen name="reader-settings" options={sheetScreenOptions} />
        <Stack.Screen name="mushaf-offer" options={sheetScreenOptions} />
        <Stack.Screen name="tajweed-legend" options={sheetScreenOptions} />
        <Stack.Screen name="daily-goals" options={sheetScreenOptions} />
        <Stack.Screen name="ayah/[verseKey]" options={sheetScreenOptions} />
        <Stack.Screen name="ayah-share/[verseKey]" options={sheetScreenOptions} />
        <Stack.Screen name="azkar/details/[entryKey]" options={sheetScreenOptions} />
        <Stack.Screen name="azkar/player" options={sheetScreenOptions} />
        <Stack.Screen name="azkar/reminders" options={sheetScreenOptions} />
        <Stack.Screen name="zakat-currency" options={sheetScreenOptions} />
        <Stack.Screen name="tafsir/[verseKey]" options={sheetScreenOptions} />
        <Stack.Screen name="player" options={sheetScreenOptions} />
        <Stack.Screen name="azkar/index" options={pushOptions} />
        <Stack.Screen name="azkar/category/[id]" options={pushOptions} />
        <Stack.Screen name="azkar/search" options={pushOptions} />
        <Stack.Screen name="azkar/favorites" options={pushOptions} />
        <Stack.Screen name="azkar/downloads" options={pushOptions} />
        <Stack.Screen name="azkar/read/[categoryId]" options={modalLikeOptions} />
        <Stack.Screen name="azkar/entry/[entryKey]" options={modalLikeOptions} />
        <Stack.Screen name="duas/index" options={pushOptions} />
        <Stack.Screen name="duas/favorites" options={pushOptions} />
        <Stack.Screen name="duas/search" options={pushOptions} />
        <Stack.Screen name="duas/category/[id]" options={pushOptions} />
        <Stack.Screen name="duas/category/[id]/[index]" options={pushOptions} />
        <Stack.Screen name="duas/hadith/index" options={pushOptions} />
        <Stack.Screen name="duas/hadith/[duaKey]" options={pushOptions} />
        <Stack.Screen name="duas/quran/index" options={pushOptions} />
        <Stack.Screen name="duas/quran/[duaKey]" options={pushOptions} />
        <Stack.Screen name="duas/sourced/[duaKey]" options={pushOptions} />
        <Stack.Screen name="duas/sourced/[duaKey]/hadith" options={pushOptions} />
        <Stack.Screen name="duas/mine/index" options={pushOptions} />
        <Stack.Screen name="duas/mine/[id]" options={pushOptions} />
        <Stack.Screen name="duas/mine/edit" options={sheetScreenOptions} />
        <Stack.Screen name="hadith/index" options={pushOptions} />
        <Stack.Screen name="hadith/search" options={pushOptions} />
        <Stack.Screen name="hadith/downloads" options={sheetScreenOptions} />
        <Stack.Screen name="hadith/[collection]/index" options={pushOptions} />
        <Stack.Screen name="hadith/[collection]/books/[book]/index" options={pushOptions} />
        <Stack.Screen name="hadith/[collection]/books/[book]/chapters/[chapter]" options={pushOptions} />
        <Stack.Screen name="hadith/saved" options={pushOptions} />
        <Stack.Screen name="hadith/[collection]/hadith/[number]" options={pushOptions} />
        <Stack.Screen name="seerah/index" options={pushOptions} />
        <Stack.Screen name="seerah/event/[id]" options={pushOptions} />
        <Stack.Screen name="settings/suggest" options={sheetScreenOptions} />
        <Stack.Screen name="sibha" options={pushOptions} />
        <Stack.Screen name="mosques" options={pushOptions} />
        <Stack.Screen name="quiz/index" options={pushOptions} />
        <Stack.Screen name="quiz/play" options={pushOptions} />
        <Stack.Screen name="quiz/answers" options={pushOptions} />
        <Stack.Screen name="quiz/socket-check" options={pushOptions} />
        <Stack.Screen name="quiz/rooms/index" options={pushOptions} />
        <Stack.Screen name="quiz/rooms/answers" options={pushOptions} />
        <Stack.Screen name="quiz/rooms/create" options={pushOptions} />
        <Stack.Screen name="quiz/rooms/find" options={pushOptions} />
        <Stack.Screen name="quiz/rooms/join" options={pushOptions} />
        {/* A swipe must not leave a game unseen: both ask first with their own button. */}
        <Stack.Screen name="quiz/rooms/room" options={{ ...pushOptions, fullScreenGestureEnabled: false, gestureEnabled: false }} />
        <Stack.Screen name="quiz/rooms/challenge" options={{ ...pushOptions, fullScreenGestureEnabled: false, gestureEnabled: false }} />
        <Stack.Screen name="prayer-guide/index" options={pushOptions} />
        <Stack.Screen name="worship-guide/[guide]" options={pushOptions} />
        <Stack.Screen name="worship-guide/book/[book]/index" options={pushOptions} />
        <Stack.Screen name="worship-guide/book/[book]/[chapter]" options={pushOptions} />
        <Stack.Screen name="reminders" options={pushOptions} />
        <Stack.Screen name="reminders/recommended" options={sheetScreenOptions} />
        <Stack.Screen name="hijri/adjust" options={sheetScreenOptions} />
        <Stack.Screen name="hijri/index" options={pushOptions} />
        <Stack.Screen name="moon/index" options={pushOptions} />
        <Stack.Screen name="khatma/index" options={pushOptions} />
        <Stack.Screen name="khatma/[id]" options={pushOptions} />
        <Stack.Screen name="khatma/form" options={pushOptions} />
        <Stack.Screen name="asmaa/index" options={pushOptions} />
        <Stack.Screen name="asmaa/[slug]" options={pushOptions} />
        <Stack.Screen name="muhasaba/index" options={pushOptions} />
        <Stack.Screen name="muhasaba/week" options={pushOptions} />
        <Stack.Screen name="muhasaba/setup" options={pushOptions} />
        <Stack.Screen name="rewards/index" options={pushOptions} />
        <Stack.Screen name="rewards/streak" options={pushOptions} />
        <Stack.Screen name="rewards/badge/[id]" options={sheetScreenOptions} />
        {/* The mushaf turns pages sideways, so only a swipe from the edge leaves the reader. */}
        <Stack.Screen name="read/[verseKey]" options={{ ...pushOptions, fullScreenGestureEnabled: false }} />
        <Stack.Screen name="listen/index" options={pushOptions} />
        <Stack.Screen name="listen/reciter/[id]" options={pushOptions} />
        <Stack.Screen name="salah/index" options={pushOptions} />
        <Stack.Screen name="salah/qibla" options={pushOptions} />
        <Stack.Screen name="adhan-sound" options={pushOptions} />
        <Stack.Screen name="search" options={pushOptions} />
        <Stack.Screen name="discover" options={pushOptions} />
        <Stack.Screen name="zakat" options={pushOptions} />
        <Stack.Screen name="zakat-fitr" options={pushOptions} />
        <Stack.Screen name="settings/index" options={pushOptions} />
        <Stack.Screen name="settings/downloads" options={pushOptions} />
        <Stack.Screen name="settings/sources" options={pushOptions} />
        <Stack.Screen name="settings/widgets" options={pushOptions} />
      </Stack>
      )}
      {/* Asks for exact-alarm access once the default prayer bells turn on (ADR 0064). */}
      {ready && splashFinished && <DefaultBellsExactAlarmPrompt />}
      {/* Blocks the app when this version is below the API's minimum (ADR 0060). */}
      {ready && splashFinished && <ForceUpdateGate />}
      {/* The newest unseen «What's new» announcement, once, over the tabs and never with the update pop-up (ADR 0103). */}
      {ready && splashFinished && <WhatsNewGate />}
      {ready && splashFinished && <NewsSheetGate />}
      {/* The one-time «الأوسمة والمواظبة» intro on Home, and the badges earned since the last time (rewards.md §5.3–5.4). */}
      {ready && splashFinished && <RewardsIntroGate />}
      {ready && splashFinished && <CelebrationGate />}
    </ThemeProvider>
  );
}
