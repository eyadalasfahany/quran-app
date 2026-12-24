import { type Href, router, useSegments } from 'expo-router';
import { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StatusBar, View, useWindowDimensions } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';

import { openContentDb } from '@/core/db/content/open';
import type { SqlExecutor } from '@/core/db/sql-executor';
import { formatNumber, type Locale } from '@/core/i18n';
import { useWindowClass } from '@/core/layout';
import { useSvgMushafPack, type SvgMushafKey, type SvgMushafPackReader } from '@/core/mushaf-pack';
import { useTheme } from '@/core/theme';
import { MiniPlayer } from '@/features/audio/components/MiniPlayer';
import { nextAyah, pause, previousAyah } from '@/features/audio/player';
import { usePlayerStore } from '@/features/audio/playerStore';
import { useAudioAvailable } from '@/features/audio/hooks/useAudioAvailable';
import { playVerse } from '@/features/audio/play-verse';
import { KhatmaMarkedPill } from '@/features/khatma/components/KhatmaMarkedPill';
import { toLocalDateString, useActivePlans, useKhatmaMarkerVerseId } from '@/features/khatma/data';
import { subscribeKhatmaMarkedNotice } from '@/features/khatma/marked-notice';
import { readerMarkPlan } from '@/features/khatma/mark-target';
import { listBookmarks, toggleBookmark, useBookmarks, useHighlightsByVerseId } from '@/features/library/data';
import { Screen } from '@/shared/ui';

import { resolveInitialAnchor, writePlayedPlace, writeReadingAnchor } from '../anchor/reading-anchor';
import { pageForVerse } from '../anchor/page';
import { useReadingAnchor } from '../anchor/useReadingAnchor';
import { useReaderMiniCollapse } from '../mini-bar-collapse';
import { useKhatmaOrigin } from '../khatma-origin';
import { AdaptiveReaderLayout } from '../components/AdaptiveReaderLayout';
import { MushafSvgContainer } from '../components/MushafSvgContainer';
import { FocusChrome } from '../components/FocusChrome';
import { FocusReader } from '../components/FocusReader';
import { MushafPinch } from '../components/MushafPinch';
import { ReaderModeFade } from '../components/ReaderModeFade';
import { ReaderTopFade } from '../components/ReaderTopFade';
import { READER_TOOLBAR_CLEARANCE, ReaderToolbar } from '../components/ReaderToolbar';
import { DivisionStartToast } from '../components/DivisionStartToast';
import { ResumePill } from '../components/ResumePill';
import { SidePanel } from '../components/SidePanel';
import { chapterDisplayName, getChapter, listChapters } from '../data/chapters';
import { divisionStart, divisionStartOnPage, type DivisionStart, hizbPlace } from '../data/page-place';
import { getVerseByKey, getVerseRange, getVersesByPage, idToVerseKey, type VerseRecord } from '../data/verses';
import { HafsMushafList } from '../HafsMushafList';
import { panelPlacementFor, panelStripWidth } from '../layout';
import { AyahPanelContent } from '../panels/AyahPanelContent';
import { hafsKeyOfPage, pageKeyOfHafs, type RiwayahListAnchor, type RiwayahNumbering } from '../riwayah-verse';
import { ReadingList } from '../ReadingList';
import type { ReaderMode } from '../anchor/reading-anchor';
import { mushafView } from '../mushaf-svg/mushaf-view';
import { effectiveZoom, zoomAvailable } from '../mushaf-svg/mushaf-zoom';
import { shownMushafKey } from '../mushaf-svg/shown-mushaf';
import { riwayahPlaceOf, useShownRiwayahText } from '../riwayah-reading';
import type { RiwayahRowSource } from '../reading-window';
import { useChosenMushafKey } from '../mushaf-svg/useChosenMushafKey';
import { MushafRiwayahNote } from '../components/MushafRiwayahNote';
import { useMushafReturnNote } from '../mushaf-offer/useMushafReturnNote';
import { usePlayerRiwayahKey } from '../mushaf-offer/usePlayerRiwayahKey';
import { usePlayingRiwayah } from '../mushaf-offer/usePlayingRiwayah';
import { useMushafControls } from '../useMushafControls';
import { useReaderMiniFootprint } from '../useReaderMiniFootprint';
import { useReaderSelection } from '../selection';
import { useScrollHaptics } from '../scroll-haptics';
import { withSavedWash } from '../saved-wash';
import { DiscoverTipCard } from '@/features/discover/components/DiscoverTipCard';
import { useDiscoverState } from '@/features/discover/hooks/useDiscover';
import type { DiscoverId } from '@/features/discover/registry';

import { useReaderSettings } from '../settings';
import { loadTajweed } from '../tajweed/tajweed-store';
import { useRecitation } from '../useRecitation';
import { useRecitationFollow } from '../useRecitationFollow';
import { useStableReaderInsets } from '../useStableReaderInsets';
import { forgetPreviousPage, leaveReader as leavePageTurns, notePersonScroll, reportPage } from '@/features/rewards/recording/page-turns';
import { useReadingTime } from '@/features/rewards/recording/useReadingTime';

type ReaderChrome = {
  title: string;
  page: number | null;
  juz: number | null;
  rubElHizb: number | null;
  verseId: number | null;
  /** The position as drawn: the shown riwayah's number and count while its text shows (ADR 0100), Hafs otherwise. */
  place: { current: string; surah: string; total: string } | null;
};

function isAyahSheet(segment: string | undefined): boolean {
  return segment === 'ayah' || segment === 'tafsir';
}

function recitedKeyNow(): string | null {
  const player = usePlayerStore.getState();
  if ((player.status !== 'playing' && player.status !== 'loading') || player.activeVerseId === null) {
    return null;
  }
  try {
    return idToVerseKey(openContentDb().executor, player.activeVerseId) ?? null;
  } catch {
    return null;
  }
}

// The page an ayah starts on in the installed Madinah pack (ADR 0090 W6): the pack's regions, not `verses.page`.
function packPageOf(reader: SvgMushafPackReader, verseKey: string): number | undefined {
  const [surah, ayah] = verseKey.split(':').map(Number);
  return surah === undefined || ayah === undefined ? undefined : (reader.pageForAyah(surah, ayah) ?? undefined);
}

function loadChrome(executor: SqlExecutor, verseKey: string, locale: Locale, riwayah?: RiwayahRowSource, joiner = ''): ReaderChrome {
  const verse = getVerseByKey(executor, verseKey);
  if (verse === undefined) {
    return { juz: null, page: null, place: null, rubElHizb: null, title: verseKey, verseId: null };
  }
  const chapter = getChapter(executor, verse.chapterId);
  const title = chapter === undefined ? verseKey : chapterDisplayName(chapter, locale);
  const shown = riwayah === undefined ? undefined : riwayahPlaceOf(riwayah, verse, locale, joiner);
  const place =
    chapter === undefined
      ? null
      : shown === null
        ? null
        : shown === undefined
          ? { current: formatNumber(verse.verseNumber, locale), surah: chapterDisplayName(chapter, locale), total: formatNumber(chapter.versesCount, locale) }
          : { current: shown.current, surah: chapterDisplayName(chapter, locale), total: shown.total };
  return { juz: verse.juz, page: verse.page, place, rubElHizb: verse.rubElHizb, title, verseId: verse.id };
}

// The Discover tour steps whose tip shows on the Quran screen (ADR 0053).
const READER_TOUR_STEPS = ['reader.mushaf', 'reader.reading', 'reader.focus', 'reader.tafsir'] as const satisfies readonly DiscoverId[];

export function ReaderScreen({
  verseKey,
  markPlace = false,
  khatmaPlanId = null,
}: {
  verseKey: string;
  markPlace?: boolean;
  /** The khatma the reader was opened from (`?khatma=`): its marker shows, and its ayah sheet marks it directly. */
  khatmaPlanId?: string | null;
}) {
  const { t, i18n } = useTranslation();
  const insets = useContext(SafeAreaInsetsContext) ?? { bottom: 0, left: 0, right: 0, top: 0 };
  const segments = useSegments();
  const width = useWindowDimensions().width;
  const windowClass = useWindowClass();
  const theme = useTheme();
  const locale: Locale = i18n.language === 'en' ? 'en' : 'ar';
  // Opening a surah while audio plays shows that surah. The recited ayah stays the continue-reading place,
  // and the reader moves to it only from the return control.
  const [openedAway] = useState(() => {
    const route = resolveInitialAnchor({ verseKey });
    const playingKey = recitedKeyNow();
    const away = playingKey !== null && route.verseKey !== playingKey;
    if (!away) {
      writeReadingAnchor(route);
    }
    return away;
  });
  const anchor = useReadingAnchor();
  const mode = useReaderSettings((state) => state.mode);
  // Mushaf hides the toolbar, the player bar and the status bar until a tap shows them (ADR 0104); audio keeps playing.
  const controls = useMushafControls(mode);
  // Hiding the status bar (and Android's navigation bar) can drop the live insets, so the page box (the Mushaf lists and
  // the mini player's slot under them) reads the largest seen. The toolbar, the fade and the panel follow the live ones.
  const pageInsets = useStableReaderInsets();
  const reduceMotion = useReducedMotion();
  const fontScale = useReaderSettings((state) => state.fontScale);
  const mushafZoom = useReaderSettings((state) => state.mushafZoom);
  const tafsirId = useReaderSettings((state) => state.tafsirId);
  const selection = useReaderSelection();
  const inlineTafsirOpen = useReaderSelection((state) => state.inlineTafsirOpen);
  const highlights = useHighlightsByVerseId();
  const bookmarks = useBookmarks();
  // Every saved ayah washes green (ADR 0136). The id list is rebuilt only when the bookmark rows change.
  const savedVerseIds = useMemo(() => bookmarks.data.flatMap((bookmark) => (bookmark.kind === 'verse' ? [bookmark.verseId] : [])), [bookmarks.data]);
  const drawnHighlights = useMemo(() => withSavedWash(highlights, savedVerseIds), [highlights, savedVerseIds]);
  const markerPlan = readerMarkPlan(useActivePlans().data, khatmaPlanId, toLocalDateString(new Date()));
  const khatmaMarkerVerseId = useKhatmaMarkerVerseId(markerPlan?.id);
  const [showMarkedPill, setShowMarkedPill] = useState(false);
  const [divisionToast, setDivisionToast] = useState<DivisionStart | null>(null);
  const mushafDivisionPageRef = useRef<number | null>(null);
  const divisionPrimedRef = useRef({ focus: false, mushaf: false, reading: false });
  const onKhatmaMarked = useCallback(() => {
    setShowMarkedPill(true);
  }, []);
  useEffect(() => subscribeKhatmaMarkedNotice(onKhatmaMarked), [onKhatmaMarked]);
  // The ayah sheet is a separate route, so it reads the origin from this store. Cleared when the reader leaves or opens without it.
  useEffect(() => {
    useKhatmaOrigin.getState().setPlanId(khatmaPlanId);
    return () => {
      useKhatmaOrigin.getState().setPlanId(null);
    };
  }, [khatmaPlanId]);
  // The tajweed colour data (ADR 0121) loads with the reader, not at app start. A failed read is retried on the next mount.
  useEffect(() => {
    loadTajweed().catch(() => undefined);
  }, []);
  const haptics = useScrollHaptics(mode);
  // The bar (or its collapsed capsule) shows in Reading and Mushaf only, and its footprint comes from one hook, so the
  // dock, the resume pill and the lists' insets agree. Focus has its own transport.
  const mini = useReaderMiniFootprint();
  const showMiniBar = mini.shown;
  const [visibleVerseKey, setVisibleVerseKey] = useState<string | null>(null);
  // The ayah last reported on screen, by a scroll or by the recitation: the page a hand scroll starts from (ADR 0133).
  const onScreenKeyRef = useRef<string | null>(null);
  const [pinnedVerseKey, setPinnedVerseKey] = useState<string | null>(null);
  // Opened from a continue-reading control, Mushaf and Reading mark the saved ayah until the first drag or a mode change (ADR 0070).
  const [placeVerseKey, setPlaceVerseKey] = useState<string | null>(() =>
    markPlace ? resolveInitialAnchor({ verseKey }).verseKey : null,
  );
  const [bookmarkOverride, setBookmarkOverride] = useState<{ verseId: number; value: boolean } | null>(null);
  // The ayah at the top of the Mushaf after the last hand scroll, with the view key it was read against. While audio
  // plays or a surah was opened away the anchor stays put, so this is where a Mushaf view mounted by a pinch across 1×
  // opens. It holds only while the view key is unchanged; following and a mode change drop it.
  const [mushafTop, setMushafTop] = useState<{ verseKey: string; viewKey: string } | null>(null);
  // The page key the riwayah list was last moved to, for the Hafs key it was moved to (ADR 0100). A hand scroll that
  // stays on the same Hafs key never changes it, so the list does not scroll itself.
  const [listAnchor, setListAnchor] = useState<RiwayahListAnchor | null>(null);
  // A pin (Focus's current ayah, or the resume pill's target) belongs to the mode that set it. Another
  // mode opens at the saved place, which already holds that ayah.
  const [pinMode, setPinMode] = useState(mode);
  if (pinMode !== mode) {
    setPinMode(mode);
    setPinnedVerseKey(null);
    setPlaceVerseKey(null);
    setMushafTop(null);
    setListAnchor(null);
  }

  useEffect(() => {
    divisionPrimedRef.current = { focus: false, mushaf: false, reading: false };
    mushafDivisionPageRef.current = null;
    // A mode change only sets the page it opens on: the pages turned before it do not count.
    forgetPreviousPage();
    onScreenKeyRef.current = null;
  }, [mode]);

  // A window change (rotation, a fold) re-anchors the list: its scroll is not the person's, so the page is forgotten.
  useEffect(() => {
    forgetPreviousPage();
  }, [windowClass]);
  // Leaving the reader by any route finishes page 604 when it was the page on screen.
  useEffect(() => () => leavePageTurns(), []);
  useReadingTime();

  const executor = useMemo(() => {
    try {
      return openContentDb().executor;
    } catch {
      return null;
    }
  }, []);
  const surahStartPages = useMemo(
    () => new Set(executor ? listChapters(executor).map((chapter) => chapter.pageStart) : []),
    [executor],
  );

  // The recitation: the ayah being recited, and whether the reader follows it (playing and not dragged away).
  const audioAvailable = useAudioAvailable();
  const { activeWord, recitedRiwayahKey, recitedVerseKey, status } = useRecitation(executor);
  const follow = useRecitationFollow(!openedAway);
  const playing = status === 'playing';
  const active = status === 'playing' || status === 'loading';
  // The riwayah of the playing reciter, once its mushaf is installed (step 14); the player's reciter's riwayah otherwise.
  const playingRiwayah = usePlayingRiwayah();
  const playerRiwayah = usePlayerRiwayahKey();
  const playerChapterId = usePlayerStore((state) => state.chapterId);
  // The Madinah pages show once the riwayah's pack is in the manifest or installed (ADR 0090 decision 4). While
  // they show in Mushaf mode, the page numbers come from the pack (Q2); Reading and Focus keep `verses.page`.
  const chosenMushaf = useChosenMushafKey();
  const shownMushaf: SvgMushafKey = shownMushafKey({ chosen: chosenMushaf, playing: active, reciterRiwayah: playingRiwayah });
  // Reading and Focus draw the shown riwayah's own text (ADR 0100); Hafs, or a text not yet on the device, draws Hafs.
  const shownText = useShownRiwayahText(shownMushaf);
  const svgPack = useSvgMushafPack(shownMushaf);
  const svgShown = svgPack.availableVersion !== null || svgPack.status === 'installed';
  const svgReader = svgShown ? svgPack.reader : null;
  // The printed pages show whenever the pack does; zoom re-wraps them where the pack has word data (item 9). Without
  // the pack, the flowed Tanzil text is the fallback and its pages are `verses.page`.
  const view = mushafView({ svgShown });
  const zoomOn = zoomAvailable(svgReader);
  const zoom = effectiveZoom(mushafZoom, zoomOn);
  const packPages = mode === 'mushaf' && view === 'svg' && svgReader !== null;
  // A riwayah recitation highlights its own ayah and word on its mushaf (step 14). Reading, Focus and Hafs keep the Hafs key.
  const riwayahOnPage = mode === 'mushaf' && shownMushaf !== 'hafs' && svgReader !== null;
  const followKey = follow.following && playing ? (riwayahOnPage ? recitedRiwayahKey : recitedVerseKey) : null;
  // Page boundary (ADR 0100): riwayah pages number their own ayahs; the reader stores and shows Hafs keys. Only a ready
  // riwayah page converts. Hafs and a text that is not ready pass keys through unchanged.
  const followHafsKey = followKey !== null && riwayahOnPage ? hafsKeyOfPage(shownText.numbering, shownMushaf, followKey) : followKey;
  const hafsOfPage = (key: string): string => (riwayahOnPage ? hafsKeyOfPage(shownText.numbering, shownMushaf, key) : key);
  const pageOfHafsKey = (key: string): string => (riwayahOnPage ? pageKeyOfHafs(shownText.numbering, shownMushaf, key) : key);
  // Pages turned by the recitation following do not count; once following starts, the next page only sets the previous one.
  useEffect(() => {
    if (followKey !== null) {
      forgetPreviousPage();
      onScreenKeyRef.current = followHafsKey;
    }
  }, [followHafsKey, followKey]);
  if (followKey !== null && mushafTop !== null) {
    setMushafTop(null);
  }
  const returnNote = useMushafReturnNote({ active, chosen: chosenMushaf, mushafMode: mode === 'mushaf', shown: shownMushaf });
  // The declined note: the playing reciter's riwayah has no installed mushaf, so the Hafs pages show with no highlight.
  const declinedRiwayah = mode === 'mushaf' && status !== 'idle' && playerRiwayah !== null && playingRiwayah === null ? playerRiwayah : null;
  const riwayahNote =
    returnNote !== null
      ? t('reader.mushafOffer.noteReturn', { name: t(`reader.mushafs.${returnNote}.name`) })
      : declinedRiwayah !== null
        ? t('reader.mushafOffer.noteDeclined', { name: t(`reader.mushafs.${declinedRiwayah}.name`) })
        : mode !== 'mushaf' && shownText.missingKey !== null
          ? t('reader.riwayah.notReady', { name: t(`reader.mushafs.${shownText.missingKey}.name`) })
          : null;
  const pageOfVerse = useCallback(
    (verseKey: string): number | undefined => {
      if (packPages && svgReader !== null) {
        return packPageOf(svgReader, riwayahOnPage ? pageKeyOfHafs(shownText.numbering, shownMushaf, verseKey) : verseKey);
      }
      return executor === null ? undefined : pageForVerse(executor, verseKey);
    },
    [executor, packPages, riwayahOnPage, shownMushaf, shownText.numbering, svgReader],
  );

  const versesOnMushafPage = useCallback(
    (page: number, fallbackKey: string): VerseRecord[] => {
      if (executor === null) {
        return [];
      }
      if (packPages && svgReader !== null) {
        // The pack's regions number the riwayah's ayahs; the verses are Hafs records (ADR 0100).
        const toHafs = (key: string) => (riwayahOnPage ? hafsKeyOfPage(shownText.numbering, shownMushaf, key) : key);
        const keys = new Set(
          svgReader.regionsForPage(page).map((region) => toHafs(`${region.surah}:${region.ayah}`)),
        );
        if (keys.size === 0) {
          const first = svgReader.firstAyahOnPage(page);
          if (first !== null) {
            keys.add(toHafs(`${first.surah}:${first.ayah}`));
          }
        }
        if (keys.size === 0) {
          const fallback = getVerseByKey(executor, fallbackKey);
          return fallback === undefined ? [] : [fallback];
        }
        return [...keys]
          .map((key) => getVerseByKey(executor, key))
          .filter((verse): verse is VerseRecord => verse !== undefined)
          .sort((left, right) => left.id - right.id);
      }
      const onPage = getVersesByPage(executor, page);
      if (onPage.length > 0) {
        return onPage;
      }
      const fallback = getVerseByKey(executor, fallbackKey);
      return fallback === undefined ? [] : [fallback];
    },
    [executor, packPages, riwayahOnPage, shownMushaf, shownText.numbering, svgReader],
  );

  const showDivisionToast = useCallback((start: DivisionStart | null) => {
    if (start === null) {
      return;
    }
    setDivisionToast((shown) => (shown?.kind === start.kind && shown.n === start.n ? shown : start));
  }, []);

  const considerDivisionStart = useCallback(
    (verse: VerseRecord, channel: 'focus' | 'mushaf' | 'reading') => {
      if (executor === null) {
        return;
      }
      if (!divisionPrimedRef.current[channel]) {
        divisionPrimedRef.current[channel] = true;
        return;
      }
      const previous =
        verse.id > 1 ? getVerseRange(executor, verse.id - 1, verse.id - 1)[0] : undefined;
      showDivisionToast(
        divisionStart(
          previous === undefined
            ? null
            : { juz: previous.juz, hizb: previous.hizb, rubElHizb: previous.rubElHizb },
          { juz: verse.juz, hizb: verse.hizb, rubElHizb: verse.rubElHizb },
        ),
      );
    },
    [executor, showDivisionToast],
  );

  const considerDivisionStartOnPage = useCallback(
    (page: number, fallbackKey: string) => {
      if (executor === null) {
        return;
      }
      if (!divisionPrimedRef.current.mushaf) {
        divisionPrimedRef.current.mushaf = true;
        return;
      }
      const verses = versesOnMushafPage(page, fallbackKey);
      const first = verses[0];
      if (first === undefined) {
        return;
      }
      const previous =
        first.id > 1 ? getVerseRange(executor, first.id - 1, first.id - 1)[0] : undefined;
      showDivisionToast(
        divisionStartOnPage(
          verses,
          previous === undefined
            ? null
            : { juz: previous.juz, hizb: previous.hizb, rubElHizb: previous.rubElHizb },
        ),
      );
    },
    [executor, showDivisionToast, versesOnMushafPage],
  );

  const placement = panelPlacementFor(width, windowClass);
  const routeVerseKey = resolveInitialAnchor({ verseKey }).verseKey;
  // The page on screen: the recited ayah while following, otherwise the surah that was opened or the saved place.
  const viewKey = followHafsKey ?? pinnedVerseKey ?? (openedAway ? routeVerseKey : anchor.verseKey);
  const focusKey = viewKey;
  // Focus keeps the last followed ayah on the stage, so a pause or a buffering gap never turns it back to an older pin.
  if (mode === 'focus' && followHafsKey !== null && pinnedVerseKey !== followHafsKey) {
    setPinnedVerseKey(followHafsKey);
  }
  // Focus shows one ayah, so while the recited ayah is on the stage the reader is with the recitation, even after a step
  // or a nudge paused the following. When the recitation leaves that ayah, or reaches the one stepped to, it goes on
  // (ADR 0143). An ayah turned away from the recitation stays put until the return pill or a play.
  const { following: isFollowing, resume: resumeFollow } = follow;
  const lastRecitedKey = useRef(recitedVerseKey);
  useEffect(() => {
    const before = lastRecitedKey.current;
    // The highlight is empty for a moment between surahs: the ayah before the gap is the one that counts.
    if (recitedVerseKey === null || recitedVerseKey === before) {
      return;
    }
    lastRecitedKey.current = recitedVerseKey;
    if (mode === 'focus' && active && !isFollowing && (before === focusKey || recitedVerseKey === focusKey)) {
      resumeFollow();
    }
  }, [active, focusKey, isFollowing, mode, recitedVerseKey, resumeFollow]);
  const mushafAnchorKey = mushafTop !== null && mushafTop.viewKey === viewKey ? mushafTop.verseKey : viewKey;
  // The links to Hafs arrive (a download ends) while a riwayah page is open: the list keeps the key it already has, so the
  // page does not move. The next hand scroll reports an ayah that is linked.
  const unlinkedPage = riwayahOnPage && shownText.numbering === undefined ? shownMushaf : null;
  const [lastUnlinkedPage, setLastUnlinkedPage] = useState(unlinkedPage);
  if (unlinkedPage !== lastUnlinkedPage) {
    setLastUnlinkedPage(unlinkedPage);
    if (riwayahOnPage && lastUnlinkedPage === shownMushaf) {
      setListAnchor({ hafsKey: mushafAnchorKey, pageKey: mushafAnchorKey, shown: shownMushaf });
    }
  }
  // The riwayah list's anchor is a riwayah page key. Following anchors on the recited riwayah ayah, as it always did.
  const keptListKey =
    listAnchor !== null && listAnchor.shown === shownMushaf && listAnchor.hafsKey === mushafAnchorKey ? listAnchor.pageKey : null;
  const listAnchorKey = riwayahOnPage ? (followKey ?? keptListKey ?? pageOfHafsKey(mushafAnchorKey)) : mushafAnchorKey;
  const { setVisible } = anchor;
  // Stopping a riwayah recitation returns to the chosen mushaf at the start of the surah: no ayah map exists between riwayat.
  useEffect(() => {
    if (returnNote === null || svgReader === null || playerChapterId === null) {
      return;
    }
    const verseKey = `${playerChapterId}:1`;
    const page = packPageOf(svgReader, verseKey);
    if (page === undefined) {
      return;
    }
    setVisible({ page, verseKey });
  }, [playerChapterId, returnNote, setVisible, svgReader]);
  // Listening owns the continue-reading place whenever an ayah is playing, including when this screen is showing
  // another surah. The reader's own scroll writes the place only while nothing is playing.
  useEffect(() => {
    if (!active || recitedVerseKey === null) {
      return;
    }
    const page = pageOfVerse(recitedVerseKey) ?? null;
    writePlayedPlace(recitedVerseKey, page);
    if (follow.following) {
      setVisible({ page, verseKey: recitedVerseKey });
    }
  }, [active, follow.following, pageOfVerse, recitedVerseKey, setVisible]);
  const chrome = useMemo(
    () =>
      executor === null
        ? { juz: null, page: null, place: null, rubElHizb: null, title: viewKey, verseId: null }
        : loadChrome(executor, viewKey, locale, shownText.source, t('reader.riwayah.joiner')),
    // The source is memoised by the shown riwayah's text, so the position follows the text as it switches.
    [executor, viewKey, locale, shownText.source, t],
  );
  const chromePage = packPages ? (svgReader === null ? null : (packPageOf(svgReader, pageOfHafsKey(viewKey)) ?? chrome.page)) : chrome.page;
  const focusPosition =
    chrome.place === null
      ? chrome.title
      : t('reader.focus.position', {
          current: chrome.place.current,
          surah: chrome.place.surah,
          total: chrome.place.total,
        });
  const hizb = chromePage !== null && chrome.juz !== null && chrome.rubElHizb !== null ? hizbPlace(chrome.rubElHizb) : null;
  const subtitle =
    hizb === null || chromePage === null || chrome.juz === null
      ? undefined
      : t('reader.toolbar.pagePlace', {
          hizb: formatNumber(hizb.hizb, locale),
          juz: formatNumber(chrome.juz, locale),
          page: formatNumber(chromePage, locale),
          quarter: formatNumber(hizb.quarter, locale),
        });

  useEffect(() => {
    if (anchor.mode !== mode) {
      anchor.setMode(mode);
    }
    // setMode persists whatever verse the anchor held. Playing keeps the recited ayah in front of that.
    if (active && recitedVerseKey !== null) {
      writePlayedPlace(recitedVerseKey, pageOfVerse(recitedVerseKey) ?? null);
    }
  }, [active, anchor, mode, pageOfVerse, recitedVerseKey]);

  useEffect(() => {
    // Following sets the recited ayah's page itself (above); this would write the stale anchor over it.
    if (executor === null || mode !== 'mushaf' || anchor.page !== null || followKey !== null || openedAway || active) {
      return;
    }
    const page = pageOfVerse(anchor.verseKey);
    if (page !== undefined) {
      anchor.setVisible({ page, verseKey: anchor.verseKey });
    }
  }, [active, anchor, executor, followKey, mode, openedAway, pageOfVerse]);

  const storedBookmarked = useMemo(() => {
    if (chrome.verseId === null) {
      return false;
    }
    try {
      return listBookmarks().some((bookmark) => bookmark.verseId === chrome.verseId);
    } catch {
      return false;
    }
  }, [chrome.verseId]);
  const bookmarked =
    bookmarkOverride !== null && bookmarkOverride.verseId === chrome.verseId
      ? bookmarkOverride.value
      : storedBookmarked;

  // Opened by a deep link or restored at launch, the reader has nothing under it to go back to.
  const leaveReader = () => {
    leavePageTurns();
    if (router.canGoBack()) {
      router.back();
      return;
    }
    router.replace('/(main)/(home)' as Href);
  };

  // The numbering of the key (ADR 0100): a riwayah page tap carries the riwayah's own ayah number, Reading and Focus keys are Hafs.
  const openVerse = (key: string, riwayah: SvgMushafKey, numbering: RiwayahNumbering) => {
    useReaderSelection.getState().selectVerse(key, placement, riwayah, numbering);
    if (placement === 'sheet') {
      const query = riwayah === 'hafs' ? '' : `?riwayah=${riwayah}${numbering === 'hafs' ? '&numbering=hafs' : ''}`;
      router.push(`/ayah/${key}${query}` as Href);
    }
  };
  // Reading, Focus and the Hafs text: Hafs keys, drawn in the shown riwayah when its text is ready (numbering hafs).
  const selectVerse = (key: string) => openVerse(key, shownMushaf, 'hafs');
  // A tap on a riwayah page: the riwayah's own numbers. Hafs pages are Hafs.
  const selectShownVerse = (key: string) => openVerse(key, shownMushaf, shownMushaf === 'hafs' ? 'hafs' : 'riwayah');

  const onReadingTafsir = (key: string) => {
    useReaderSelection.getState().selectVerse(key, placement, shownMushaf, 'hafs');
    useReaderSelection.getState().toggleInlineTafsir();
  };

  // A sheet covers the reader without changing it: the toolbar stays, the page keeps its inset and scroll,
  // and the resume pill stays hidden while the sheet is open.
  const sheetOpen = segments.some(
    (segment) => segment === 'reader-settings' || segment === 'tajweed-legend' || segment === 'ayah' || segment === 'tafsir',
  );
  const focus = mode === 'focus';
  const shownKey = focus ? viewKey : visibleVerseKey;
  const recitingAway = playing && recitedVerseKey !== null && !follow.following && shownKey !== recitedVerseKey;
  const showResume = !sheetOpen && recitingAway;

  // Play from the focused ayah, or pause when the player is active.
  const playFocused = () => {
    if (active) {
      pause();
      return;
    }
    void playVerse(focusKey);
  };
  // A previous or next step in Focus also moves the recitation, when the player holds this surah.
  const stepRecitation = (key: string, way: 'next' | 'previous') => {
    const chapterId = executor === null ? undefined : getVerseByKey(executor, key)?.chapterId;
    if (chapterId === undefined || usePlayerStore.getState().chapterId !== chapterId) {
      return;
    }
    void (way === 'next' ? nextAyah() : previousAyah());
  };

  // Focus leaves the reader's toolbar; Back from Focus returns to the mode Focus was entered from.
  const setMode = useReaderSettings((state) => state.setMode);
  const focusReturn = useRef<ReaderMode>('mushaf');
  useEffect(() => {
    if (mode !== 'focus') {
      focusReturn.current = mode;
    }
  }, [mode]);

  // The strip is reserved only while a docked panel is open, matching AdaptiveReaderLayout.
  const gutter = placement === 'docked' && selection.panelOpen ? panelStripWidth() : 0;
  const topInset = insets.top + READER_TOOLBAR_CLEARANCE;

  const { tourStep } = useDiscoverState();
  const readerTourStep = tourStep !== null && (READER_TOUR_STEPS as readonly DiscoverId[]).includes(tourStep);

  // The props the Mushaf views share (the Madinah list and the Hafs list take the same ones).
  const mushafShared = {
    anchorVerseKey: listAnchorKey,
    bottomInset: 0,
    // Constant in Mushaf: the page never moves when the controls show or hide (ADR 0104).
    contentBottomInset: pageInsets.bottom,
    followKey,
    highlightsByVerseId: drawnHighlights,
    khatmaMarkerVerseId,
    onOpenAyahActions: selectVerse,
    onSelectVerseKey: selectVerse,
    onTapPage: controls.toggle,
    onTopAyah: (page: number, pageKey: string) => {
      // A riwayah page reports its own ayah; the reader stores the group's Hafs ayah (ADR 0100). A move to another Hafs key
      // is the only report that changes the list's anchor, so the list keeps its place while the key stays.
      const verseKey = hafsOfPage(pageKey);
      if (riwayahOnPage && verseKey !== mushafAnchorKey) {
        setListAnchor({ hafsKey: verseKey, pageKey, shown: shownMushaf });
      }
      setVisibleVerseKey(verseKey);
      onScreenKeyRef.current = verseKey;
      setMushafTop({ verseKey, viewKey });
      if (followKey === null) {
        reportPage(page);
      }
      // While audio plays, listening keeps the continue-reading place.
      if (followKey === null && !active) {
        anchor.setVisible({ page, verseKey });
      }
    },
    onUserScrollStart: () => {
      notePersonScroll(pageOfVerse(onScreenKeyRef.current ?? viewKey));
      setPlaceVerseKey(null);
      controls.hide();
      // A hand scroll collapses a bar the reader opened in a short window (ADR 0090 amendment, item 8).
      useReaderMiniCollapse.getState().setShortOpen(false);
      follow.onUserScrollStart();
    },
    onVisiblePage: (page: number, pageKey: string) => {
      const key = hafsOfPage(pageKey);
      // A page report never moves the place: only a hand scroll does, when it ends (ADR 0073).
      setVisibleVerseKey(pageOfVerse(viewKey) === page ? viewKey : key);
      haptics.onPage(page, surahStartPages.has(page));
      if (mushafDivisionPageRef.current !== page) {
        mushafDivisionPageRef.current = page;
        considerDivisionStartOnPage(page, key);
      }
    },
    placeVerseKey: placeVerseKey === null ? null : pageOfHafsKey(placeVerseKey),
    recitedVerseKey: riwayahOnPage ? recitedRiwayahKey : recitedVerseKey,
    recitedWord: activeWord,
    testID: 'reader-mushaf',
    topInset: pageInsets.top,
  };

  return (
    <Screen accessibilityLabel={viewKey} surface="surfacePage" testID="reader-screen" topInset={false}>
      {/* The status bar slides with the controls. React Native's own, so it sets only `hidden` and keeps the app's style. */}
      {mode === 'mushaf' ? <StatusBar animated={!reduceMotion} hidden={controls.hidden} showHideTransition="slide" /> : null}
      {divisionToast !== null ? (
        <DivisionStartToast
          onDone={() => setDivisionToast(null)}
          start={divisionToast}
          topInset={insets.top}
        />
      ) : null}
      <AdaptiveReaderLayout
        bottomInset={pageInsets.bottom}
        onCloseOverlay={() => useReaderSelection.getState().closePanel()}
        onMoveToPanel={() => {
          useReaderSelection.getState().setPanelOpen(true);
          if (isAyahSheet(segments[0])) {
            router.back();
          }
        }}
        onMoveToSheet={(key) => {
          useReaderSelection.getState().setPanelOpen(false);
          router.push(`/ayah/${key}` as Href);
        }}
        panel={
          <SidePanel
            onClose={() => useReaderSelection.getState().closePanel()}
            onTabChange={
              selection.numbering === 'hafs' || shownText.source !== undefined ? (tab) => useReaderSelection.getState().setPanelTab(tab) : undefined
            }
            tab={selection.panelTab}
          >
            <AyahPanelContent
              executor={executor}
              onKhatmaMarked={onKhatmaMarked}
              onTabChange={(tab) => useReaderSelection.getState().setPanelTab(tab)}
              onVerseChange={(key) => {
                // The stepper keeps the numbering it was given (ADR 0100).
                const current = useReaderSelection.getState();
                current.selectVerse(key, placement, current.riwayah, current.numbering);
              }}
              numbering={selection.numbering}
              riwayah={selection.riwayah}
              tab={selection.panelTab}
              verseKey={selection.verseKey ?? visibleVerseKey ?? viewKey}
            />
          </SidePanel>
        }
        panelOpen={selection.panelOpen}
        controlsHidden={controls.hidden}
        miniPlayer={showMiniBar ? <MiniPlayer variant="reader" /> : undefined}
        resume={
          showMarkedPill || showResume || readerTourStep ? (
            <View style={{ alignItems: 'center', alignSelf: 'stretch', gap: theme.space[2] }}>
              {/* The Discover tour's reader steps (ADR 0053): each mode explained in the mode itself, and tafsir. */}
              {readerTourStep ? (
                <View style={{ alignSelf: 'stretch', paddingHorizontal: theme.space[4] }}>
                  {READER_TOUR_STEPS.map((id) => (
                    <DiscoverTipCard id={id} key={id} />
                  ))}
                </View>
              ) : null}
              {showMarkedPill ? <KhatmaMarkedPill onDone={() => setShowMarkedPill(false)} /> : null}
              {showResume ? (
                <ResumePill
                  onPress={() => {
                    follow.resume();
                    setPinnedVerseKey(null);
                  }}
                />
              ) : null}
            </View>
          ) : null
        }
        toolbar={
          focus ? (
            <FocusChrome onExit={() => setMode(focusReturn.current)} position={focusPosition} />
          ) : (
            <>
              {/* The toolbar floats over the Mushaf page, so the page fades under it (MushafImmersiveControls). */}
              {mode === 'mushaf' ? <ReaderTopFade height={insets.top + READER_TOOLBAR_CLEARANCE + theme.space[8]} /> : null}
              <ReaderToolbar
              bookmarked={bookmarked}
              mode={mode}
              windowClass={windowClass}
              onAyahActions={() =>
                selection.verseKey === null
                  ? openVerse(
                      visibleVerseKey ?? viewKey,
                      shownMushaf,
                      shownText.numbering === undefined && mode === 'mushaf' && view === 'svg' && shownMushaf !== 'hafs' ? 'riwayah' : 'hafs',
                    )
                  : openVerse(selection.verseKey, selection.riwayah, selection.numbering)
              }
              onBack={leaveReader}
              onBookmarkPage={() => {
                if (chrome.verseId === null) {
                  return;
                }
                try {
                  setBookmarkOverride({ verseId: chrome.verseId, value: toggleBookmark(chrome.verseId) !== null });
                } catch {
                  setBookmarkOverride({ verseId: chrome.verseId, value: false });
                }
              }}
              onOpenSettings={() => router.push('/reader-settings' as Href)}
              onTogglePanel={() => useReaderSelection.getState().setPanelOpen(!useReaderSelection.getState().panelOpen)}
              panelOpen={selection.panelOpen}
              subtitle={subtitle}
              title={chrome.title}
            />
            </>
          )
        }
        topInset={insets.top}
        verseKey={selection.verseKey}
      >
        <View style={{ flex: 1 }}>
          <ReaderModeFade mode={mode === 'mushaf' ? 'mushaf' : 'text'}>
            {executor !== null && mode === 'mushaf' ? (
              // A pinch sets the page zoom where the riwayah has word data; elsewhere it does nothing.
              <MushafPinch zoomAvailable={zoomOn}>
                {view === 'svg' ? (
                  <MushafSvgContainer
                    {...mushafShared}
                    mushafKey={shownMushaf}
                    onOpenAyahActions={selectShownVerse}
                    onSelectVerseKey={selectShownVerse}
                    onReadNow={() => setMode('reading')}
                    spread={zoomOn}
                    zoom={zoom}
                  />
                ) : (
                  <HafsMushafList
                    {...mushafShared}
                    fontScale={fontScale}
                  />
                )}
              </MushafPinch>
            ) : null}
            {executor !== null && mode === 'focus' ? (
              <FocusReader
                riwayah={shownText.source}
                activeWord={activeWord}
                following={followKey !== null}
                fontScale={fontScale}
                highlightsByVerseId={drawnHighlights}
                onOpenActions={selectVerse}
                onPlay={audioAvailable ? playFocused : undefined}
                onStep={stepRecitation}
                onUserMove={() => {
                  notePersonScroll(pageOfVerse(focusKey));
                  follow.onUserScrollStart();
                }}
                onVerseChange={(key) => {
                  setPinnedVerseKey(key);
                  const turnedTo = pageOfVerse(key);
                  if (followKey === null && turnedTo !== undefined) {
                    reportPage(turnedTo);
                  }
                  if (!active) {
                    anchor.setVisible({ verseKey: key });
                  }
                  const verse = getVerseByKey(executor, key);
                  if (verse !== undefined) {
                    considerDivisionStart(verse, 'focus');
                  }
                }}
                playing={active}
                recitedVerseKey={recitedVerseKey}
                topInset={topInset}
                verseKey={focusKey}
              />
            ) : null}
            {executor !== null && mode === 'reading' ? (
              <ReadingList
                riwayah={shownText.source}
                activeWord={activeWord}
                anchorVerseKey={viewKey}
                audioAvailable={audioAvailable}
                bottomInset={0}
                contentBottomInset={mini.footprint}
                fontScale={fontScale}
                followKey={followKey}
                highlightsByVerseId={drawnHighlights}
                khatmaMarkerVerseId={khatmaMarkerVerseId}
                horizontalGutter={gutter}
                mode="reading"
                onOpenAyahActions={selectVerse}
                onOpenTafsir={onReadingTafsir}
                showInlineTafsir={inlineTafsirOpen}
                tafsirId={tafsirId}
                onPause={pause}
                onPlayVerseKey={(key) => void playVerse(key)}
                onSelectVerseKey={selectVerse}
                onUserScrollStart={() => {
                  notePersonScroll(pageOfVerse(onScreenKeyRef.current ?? viewKey));
                  setPlaceVerseKey(null);
                  follow.onUserScrollStart();
                }}
                placeVerseKey={placeVerseKey}
                onVisibleVerseKey={(key) => {
                  setVisibleVerseKey(key);
                  onScreenKeyRef.current = key;
                  const turnedTo = pageOfVerse(key);
                  if (followKey === null && turnedTo !== undefined) {
                    reportPage(turnedTo);
                  }
                  if (followKey === null && !active) {
                    anchor.setVisible({ verseKey: key });
                  }
                  haptics.onVerse(key);
                  const verse = getVerseByKey(executor, key);
                  if (verse !== undefined) {
                    considerDivisionStart(verse, 'reading');
                  }
                }}
                playing={playing}
                recitedVerseKey={recitedVerseKey}
                testID="reader-reading"
                topInset={topInset}
              />
            ) : null}
          </ReaderModeFade>
          {riwayahNote !== null ? (
            <View pointerEvents="box-none" style={{ end: 0, position: 'absolute', start: 0, top: insets.top + READER_TOOLBAR_CLEARANCE }}>
              <MushafRiwayahNote message={riwayahNote} testID="mushaf-riwayah-note" />
            </View>
          ) : null}
        </View>
      </AdaptiveReaderLayout>
    </Screen>
  );
}
