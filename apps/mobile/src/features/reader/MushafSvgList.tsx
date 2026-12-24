import { tajweedColorNames } from '@quran/design-tokens';
import { FlashList, type FlashListRef, type ListRenderItemInfo } from '@shopify/flash-list';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type Ref } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, useWindowDimensions, View, type LayoutChangeEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useReducedMotion } from 'react-native-reanimated';

import { openContentDb } from '@/core/db/content/open';
import { formatNumber, type Locale } from '@/core/i18n';
import { useSvgMushafTajweedPack, type SvgMushafKey, type SvgMushafPackReader, type WordBox } from '@/core/mushaf-pack';
import { isShortWindowHeight } from '@/core/layout/window-class';
import { useTheme } from '@/core/theme';
import { PageDivider, useContrastColors, type HighlightColor } from '@/shared/ui';

import { pressedVerseKey, useReaderSelection } from './selection';

import { MushafListBackdrop } from './components/MushafListBackdrop';
import { MushafPageError } from './components/MushafPageError';
import { MushafPager, type MushafPagerRef } from './components/MushafPager';
import { MushafScrollView } from './components/MushafScrollView';
import { MushafSvgPage } from './components/MushafSvgPage';
import { MushafSvgRow } from './components/MushafSvgRow';
import { hizbPlace } from './data/page-place';
import { getVerseByKey, getVerseRange, idToVerseKey } from './data/verses';
import { offsetForAyah, topAyahAt } from './mushaf-svg/ayah-anchor';
import { ayahLabelFor } from './mushaf-svg/ayah-label';
import { MUSHAF_FRAME_SIDE, PAGE_VIEWBOX, pageHeightFor, pageWidthFor, scaleFor, spreadBoxHeight } from './mushaf-svg/page-layout';
import type { PageRegionGeometry } from './mushaf-svg/region-geometry';
import type { PageLayout } from './mushaf-svg/rewrap-layout';
import { useBoxFollow } from './mushaf-svg/useBoxFollow';
import { FOLLOW_VIEW_POSITION } from './word-follow';
import { useMushafPageLoader } from './mushaf-svg/useMushafPageLoader';
import { useReaderSettings } from './settings';
import {
  allPagesWindow,
  extendPageWindow,
  MUSHAF_PAGE_COUNT,
  pageWindowFrom,
  pagesIn,
  type PageWindow,
} from './page-window';

/** The divider's height before FlashList measures it. */
const DIVIDER_ESTIMATE = 48;
/** How long after a programmatic scroll the top-ayah report still ignores the scroll. */
const PROGRAMMATIC_MS = 450;
const NO_MARKS: ReadonlyMap<string, HighlightColor> = new Map();
const NO_REGIONS: readonly PageRegionGeometry[] = [];
const NO_BOXES: readonly WordBox[] = [];
// Stable objects: a new config each render makes FlashList rebuild its viewability tracking.
const VIEWABILITY_VERTICAL = { itemVisiblePercentThreshold: 20 };
const VIEWABILITY_HORIZONTAL = { itemVisiblePercentThreshold: 50 };

export type MushafSvgListProps = {
  mushafKey: SvgMushafKey;
  /** The installed pack, given by the container (never null here). */
  reader: SvgMushafPackReader;
  anchorVerseKey: string;
  topInset?: number;
  bottomInset?: number;
  contentBottomInset?: number;
  recitedVerseKey?: string | null;
  recitedWord?: number | null;
  followKey?: string | null;
  highlightsByVerseId?: ReadonlyMap<number, HighlightColor>;
  khatmaMarkerVerseId?: number | null;
  placeVerseKey?: string | null;
  /** The effective page zoom (ADR 0090 amendment, item 9): 1 draws the printed page; above 1 the page is re-wrapped; below 1 it is drawn narrower (ADR 0145). */
  zoom?: number;
  /**
   * The pack has word data: at 100%, a viewport taller than the page makes each page the viewport tall (ADR 0104 item 4),
   * and a short window opens the lines a little (ADR 0143).
   */
  spread?: boolean;
  onVisiblePage?: (page: number, verseKey: string) => void;
  onTopAyah?: (page: number, verseKey: string) => void;
  onSelectVerseKey?: (verseKey: string) => void;
  onOpenAyahActions?: (verseKey: string) => void;
  /** A tap on the page toggles the Mushaf controls (ADR 0104). */
  onTapPage?: () => void;
  onUserScrollStart?: () => void;
  testID?: string;
};

function parseVerseKey(verseKey: string): { surah: number; ayah: number } | null {
  const [surah, ayah] = verseKey.split(':').map(Number);
  return surah !== undefined && ayah !== undefined && Number.isInteger(surah) && Number.isInteger(ayah)
    ? { ayah, surah }
    : null;
}

/**
 * The Madinah mushaf as a vertical list of framed pages (ADR 0090). Every verse→page lookup uses the pack's regions
 * (W6), never `verses.page`. A page's size is known from the width, so the anchor scroll needs no measuring.
 */
export function MushafSvgList({
  mushafKey,
  reader,
  anchorVerseKey,
  topInset = 0,
  bottomInset = 0,
  contentBottomInset = 0,
  recitedVerseKey = null,
  recitedWord = null,
  followKey = null,
  highlightsByVerseId,
  khatmaMarkerVerseId = null,
  placeVerseKey = null,
  zoom: pageZoom = 1,
  spread = false,
  onVisiblePage,
  onTopAyah,
  onSelectVerseKey,
  onOpenAyahActions,
  onTapPage,
  onUserScrollStart,
  testID,
}: MushafSvgListProps) {
  const { t, i18n } = useTranslation();
  const locale: Locale = i18n.language === 'en' ? 'en' : 'ar';
  const theme = useTheme();
  const horizontalPaging = useReaderSettings((state) => state.mushafPageTurn) === 'horizontal';
  const colors = useContrastColors();
  const reduceMotion = useReducedMotion();
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  // The reader's column: inside the safe area, and without the sidebar or docked panel. Null until the first layout.
  const [columnWidth, setColumnWidth] = useState<number | null>(null);
  const [columnHeight, setColumnHeight] = useState<number | null>(null);
  const listRef = useRef<FlashListRef<number>>(null);
  const executor = useMemo(() => openContentDb().executor, []);
  // The tajweed colours (ADR 0121 Part B): the installed pack, for Hafs only, while the setting is on. The palette is the
  // theme's colour per tajweed colour index, in the pack's order; a colour switched off (ADR 0121) is null and draws
  // nothing. No colour on at all is the same as the colours being off: null.
  const tajweedOn = useReaderSettings((state) => state.tajweed);
  const tajweedHidden = useReaderSettings((state) => state.tajweedHidden);
  const tajweedPack = useSvgMushafTajweedPack(mushafKey);
  const tajweedReader = tajweedOn && mushafKey === 'hafs' ? tajweedPack : null;
  const tajweedPalette = useMemo(() => {
    if (tajweedReader === null) {
      return null;
    }
    const palette = tajweedColorNames.map((name) => (tajweedHidden.includes(name) ? null : theme.tajweed[name]));
    return palette.every((colour) => colour === null) ? null : palette;
  }, [tajweedReader, tajweedHidden, theme.tajweed]);
  const loader = useMushafPageLoader(reader, mushafKey, tajweedReader);
  // The page list waits for the column's size, so its first render already has the final geometry: one anchor scroll,
  // and the idle loads record only the pictures it draws. Until then only the skeleton backdrop shows.
  const measured = columnWidth !== null && columnHeight !== null;
  // The measured column already excludes the safe-area insets; only the pre-layout window width (the backdrop's, until
  // the column is measured) needs them taken off.
  const fullWidth =
    columnWidth === null
      ? pageWidthFor(windowWidth, insets.left + insets.right + 2 * theme.space[2] + 2 * MUSHAF_FRAME_SIDE)
      : pageWidthFor(columnWidth, 2 * theme.space[2] + 2 * MUSHAF_FRAME_SIDE);
  // Zoomed out (ADR 0145): the printed page, narrower and centred. The re-wrap below only knows 100% and up.
  const zoomedOut = pageZoom < 1;
  const pageWidth = zoomedOut ? fullWidth * pageZoom : fullWidth;
  const zoom = Math.max(1, pageZoom);
  const onColumnLayout = useCallback((event: LayoutChangeEvent) => {
    setColumnWidth(event.nativeEvent.layout.width);
    setColumnHeight(event.nativeEvent.layout.height);
  }, []);
  // Horizontal book paging (ADR 0115): each item must match the FlashList viewport width exactly
  // (`pagingEnabled` snaps by that width). Do not subtract list gutters here — put them inside the cell.
  const listViewportWidth =
    columnWidth === null
      ? Math.max(windowWidth - insets.left - insets.right, 1)
      : Math.max(columnWidth, 1);
  const scale = scaleFor(pageWidth);
  const isHafs = mushafKey === 'hafs';

  // Tall (ADR 0104 item 4): each page is the viewport tall, its lines spread apart, when the viewport is taller than the
  // page. A short window (a landscape phone) opens the lines a little and scrolls the page (ADR 0143). Geometry decides,
  // never the orientation or the device.
  const viewport = columnHeight === null ? null : columnHeight - topInset - bottomInset - contentBottomInset;
  const short = isShortWindowHeight(windowHeight);
  // The height of a page's box when its lines are spread (a page without a spread layout is centred in it), else null.
  const boxHeight = spread && zoom === 1 && viewport !== null ? spreadBoxHeight(pageWidth, viewport, short && !zoomedOut) : null;
  // A zoomed-out page is centred in its box as printed: spreading its lines would undo the smaller page.
  const tall = boxHeight !== null && !zoomedOut;
  const spreadUnits = !tall ? 0 : (PAGE_VIEWBOX.width * boxHeight) / pageWidth;

  // The page's geometry: spread when tall, its laid-out units at a zoom above 1, else the printed page. Pages without
  // contour data stay printed.
  const layoutOf = useCallback(
    (page: number): PageLayout | null => (tall ? loader.spread(page, spreadUnits) : zoom > 1 ? loader.layout(page, zoom) : null),
    [loader, spreadUnits, tall, zoom],
  );
  const unitsOf = useCallback(
    (page: number) => {
      const layout = layoutOf(page);
      return layout === null ? { height: PAGE_VIEWBOX.height, width: PAGE_VIEWBOX.width } : { height: layout.unitsHeight, width: layout.unitsWidth };
    },
    [layoutOf],
  );
  const scaleOf = useCallback((page: number) => scaleFor(pageWidth, unitsOf(page).width), [pageWidth, unitsOf]);
  const regionsOf = useCallback(
    (page: number): readonly PageRegionGeometry[] => layoutOf(page)?.regions ?? loader.regions(page),
    [layoutOf, loader],
  );
  const wordBoxesOf = useCallback(
    (page: number) => {
      const layout = layoutOf(page);
      return layout === null ? loader.wordBoxes(page) : layout.lines.flatMap((line) => line.wordRects);
    },
    [layoutOf, loader],
  );

  // The page the anchor ayah starts on, from the pack (W6). Without it, the list opens on page 1.
  const anchorPage = useMemo(() => {
    const parts = parseVerseKey(anchorVerseKey);
    return (parts === null ? null : reader.pageForAyah(parts.surah, parts.ayah)) ?? 1;
  }, [anchorVerseKey, reader]);
  const followPage = useMemo(() => {
    const parts = followKey === null ? null : parseVerseKey(followKey);
    return parts === null ? null : (reader.pageForAyah(parts.surah, parts.ayah) ?? null);
  }, [followKey, reader]);

  const [pageWindow, setPageWindow] = useState<PageWindow>(() =>
    horizontalPaging ? allPagesWindow() : pageWindowFrom(anchorPage),
  );
  const pages = useMemo(() => pagesIn(pageWindow), [pageWindow]);

  // Settling: the anchor scroll has not landed. The start-of-list extension and the top-ayah report wait for it.
  const settling = useRef(true);
  const visiblePage = useRef(anchorPage);
  // The anchor scroll to run once the window holds its page (on mount, and after an anchor jump to another page).
  // `following`: the line lands where the follow keeps it, a third down, so the follow does not move it again.
  const pendingScroll = useRef<{ page: number; verseKey: string; animated: boolean; following: boolean } | null>({
    animated: false,
    following: followKey !== null,
    page: anchorPage,
    verseKey: anchorVerseKey,
  });
  const programmatic = useRef(false);
  // While following, the anchor (the recited ayah) owns the page: the page above it still showing never counts as the
  // reader being elsewhere, or the next ayah on the same page would scroll again.
  const followingRef = useRef(followKey !== null);
  useLayoutEffect(() => {
    followingRef.current = followKey !== null;
  });
  const programmaticTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const markProgrammatic = useCallback(() => {
    programmatic.current = true;
    if (programmaticTimer.current !== null) {
      clearTimeout(programmaticTimer.current);
    }
    programmaticTimer.current = setTimeout(() => {
      programmatic.current = false;
      programmaticTimer.current = null;
    }, PROGRAMMATIC_MS);
  }, []);

  useEffect(
    () => () => {
      if (programmaticTimer.current !== null) {
        clearTimeout(programmaticTimer.current);
      }
    },
    [],
  );

  // A verse on another page scrolls to it (animated only while following). A page the window already holds (the next
  // page of a recitation) keeps the window: replacing the rows under the viewport would make the list jump.
  useLayoutEffect(() => {
    if (anchorPage === visiblePage.current) {
      return;
    }
    visiblePage.current = anchorPage;
    settling.current = true;
    pendingScroll.current = {
      animated: followKey !== null && !reduceMotion,
      following: followKey !== null,
      page: anchorPage,
      verseKey: anchorVerseKey,
    };
    setPageWindow((current) =>
      anchorPage < current.from || anchorPage > current.to ? pageWindowFrom(anchorPage) : current,
    );
  }, [anchorPage, anchorVerseKey, followKey, reduceMotion]);

  // A size change (rotation, a split view) or a zoom change re-anchors the reader on the same ayah, with no animation.
  // The first measured geometry is the mount's own: the anchor scroll set at mount runs on it.
  const geometryKey = `${pageWidth}:${zoom}:${tall}:${horizontalPaging}:${boxHeight ?? ''}`;
  const geometryRef = useRef<string | null>(null);
  useLayoutEffect(() => {
    if (!measured || geometryRef.current === geometryKey) {
      return;
    }
    if (geometryRef.current === null) {
      geometryRef.current = geometryKey;
      return;
    }
    geometryRef.current = geometryKey;
    visiblePage.current = anchorPage;
    settling.current = true;
    pendingScroll.current = { animated: false, following: followKey !== null, page: anchorPage, verseKey: anchorVerseKey };
    setPageWindow(horizontalPaging ? allPagesWindow() : pageWindowFrom(anchorPage));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [anchorPage, anchorVerseKey, geometryKey, horizontalPaging, measured, pageWidth]);

  // The artwork's top inside a page's item: the divider above it (when there is one), the frame's top side, and the
  // centring of a printed page in a tall box.
  const artworkTopIn = useCallback(
    (index: number, page: number) => {
      const { width: unitsWidth, height: unitsHeight } = unitsOf(page);
      const pageHeight = pageHeightFor(pageWidth, unitsWidth, unitsHeight);
      const box = boxHeight ?? pageHeight;
      const itemHeight =
        listRef.current?.getLayout(index)?.height ?? box + 2 * MUSHAF_FRAME_SIDE + (page > 1 ? DIVIDER_ESTIMATE : 0);
      return itemHeight - box - MUSHAF_FRAME_SIDE + (box - pageHeight) / 2;
    },
    [boxHeight, pageWidth, unitsOf],
  );

  // The laid-out pages around the viewable ones are computed in idle slots at the new zoom (B5).
  useEffect(() => {
    if (zoom > 1) {
      // Horizontal paging lists all 604 pages: laying them all out kept the visible page blank for seconds.
      const around = visiblePage.current;
      loader.prefetchLayouts(horizontalPaging ? pages.filter((page) => Math.abs(page - around) <= 3) : pages, zoom);
    }
  }, [horizontalPaging, loader, pages, zoom]);

  // The recited word's box, or the ayah's first line, is the line the follow keeps in view (ADR 0023, 0037).
  const followRegions = useMemo(() => (followPage === null ? [] : regionsOf(followPage)), [followPage, regionsOf]);
  const followLine = useMemo<{ y0: number; y1: number } | null>(() => {
    if (followPage === null || recitedVerseKey === null) {
      return null;
    }
    const box =
      recitedWord === null
        ? undefined
        : wordBoxesOf(followPage).find((item) => `${item.surah}:${item.ayah}` === recitedVerseKey && item.position === recitedWord);
    if (box !== undefined) {
      return { y0: box.y0, y1: box.y1 };
    }
    const first = followRegions.find((region) => region.verseKey === recitedVerseKey)?.lines[0];
    return first === undefined ? null : { y0: first.y0, y1: first.y1 };
  }, [followPage, followRegions, wordBoxesOf, recitedVerseKey, recitedWord]);
  const followIndex = followPage === null ? -1 : pages.indexOf(followPage);

  const follow = useBoxFollow({
    bottomInset: contentBottomInset,
    currentOffset: () =>
      typeof listRef.current?.getAbsoluteLastScrollOffset === 'function' ? listRef.current.getAbsoluteLastScrollOffset() : 0,
    fallbackHeight: Math.max(0, windowHeight - topInset - bottomInset),
    following: followKey !== null && followLine !== null,
    line: followLine,
    lineKey: followLine === null ? null : `${recitedVerseKey}:${recitedWord}:${followPage}`,
    pageTop: () => {
      // While the anchor scroll runs, the rows and the offset are not the ones it will land on: the follow waits for it.
      if (settling.current) {
        return null;
      }
      const list = listRef.current;
      const layout = list === null || followIndex < 0 ? undefined : list.getLayout(followIndex);
      if (list === null || layout === undefined) {
        return null;
      }
      const artTop = artworkTopIn(followIndex, followPage ?? 1);
      if (horizontalPaging) {
        return layout.y + list.getFirstItemOffset() + artTop;
      }
      return layout.y + list.getFirstItemOffset() + artTop - list.getAbsoluteLastScrollOffset();
    },
    reduceMotion,
    scale: followPage === null ? scale : scaleOf(followPage),
    scrollTo: (offset, animated) => {
      if (horizontalPaging) {
        // Page-level follow on the horizontal axis only; intra-page vertical fine-scroll stays off (ADR 0115).
        const list = listRef.current;
        if (list === null || followIndex < 0) {
          return;
        }
        markProgrammatic();
        const layout0 = list.getLayout(0);
        const layout1 = list.getLayout(1);
        const stride =
          layout0 !== undefined && layout1 !== undefined ? layout1.x - layout0.x : Math.max(listViewportWidth, 1);
        list.scrollToOffset({ animated, offset: followIndex * stride });
        return;
      }
      markProgrammatic();
      listRef.current?.scrollToOffset({ animated, offset });
    },
  });

  // The list's viewport (inside its own insets), as the follow measures it.
  const listViewport = Math.max(0, (columnHeight ?? windowHeight) - topInset - bottomInset);

  useEffect(() => {
    const pending = pendingScroll.current;
    // A rebuilt window runs it on its next commit, once the rows hold the page; the list mounts once it is measured.
    if (!measured || pending === null || !pages.includes(pending.page)) {
      return;
    }
    pendingScroll.current = null;
    const index = pages.indexOf(pending.page);
    requestAnimationFrame(() => {
      const list = listRef.current;
      if (list === null || index < 0) {
        settling.current = false;
        return;
      }
      const parts = parseVerseKey(pending.verseKey);
      // A surah's first ayah keeps the page top (its title is the page's first line), except while following: the
      // follow keeps the ayah's own line in view, wherever the surah starts on the page.
      const line =
        parts === null || (parts.ayah === 1 && !pending.following)
          ? 0
          : (offsetForAyah(regionsOf(pending.page), pending.verseKey, pageWidth, unitsOf(pending.page).width) ?? 0);
      markProgrammatic();
      if (horizontalPaging) {
        const layout0 = list.getLayout(0);
        const layout1 = list.getLayout(1);
        const stride =
          layout0 !== undefined && layout1 !== undefined ? layout1.x - layout0.x : Math.max(listViewportWidth, 1);
        const offset = index * stride;
        list.scrollToOffset({ animated: pending.animated, offset });
        requestAnimationFrame(() => {
          settling.current = false;
          follow.noteScroll(pending.animated);
        });
        return;
      }
      const target = artworkTopIn(index, pending.page) + line;
      // While following, the line lands a third down, where the follow keeps it (never scrolling above the list's start).
      const lift = pending.following
        ? Math.min(listViewport * FOLLOW_VIEW_POSITION, Math.max(0, (list.getLayout(index)?.y ?? 0) + target))
        : 0;
      void Promise.resolve(list.scrollToIndex({ animated: pending.animated, index, viewOffset: target - lift })).then(() =>
        requestAnimationFrame(() => {
          settling.current = false;
          // The follow checks the recited line again once this scroll has settled.
          follow.noteScroll(pending.animated);
        }),
      );
    });
    // Runs on every change that can set a scroll (the anchor effect's and the window's), so a set scroll is never left
    // waiting; the helpers it reads are stable for one width.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [anchorPage, anchorVerseKey, followKey, measured, pages, pageWidth, reduceMotion]);

  // Marks are keyed by verse key for Hafs only: other riwayat have their own ayah numbers, so none lands on them.
  const highlightByVerseKey = useMemo(() => {
    if (!isHafs || highlightsByVerseId === undefined) {
      return NO_MARKS;
    }
    const marks = new Map<string, HighlightColor>();
    for (const [verseId, colour] of highlightsByVerseId) {
      const key = idToVerseKey(executor, verseId);
      if (key !== undefined) {
        marks.set(key, colour);
      }
    }
    return marks;
  }, [executor, highlightsByVerseId, isHafs]);
  const khatmaKey = isHafs && khatmaMarkerVerseId !== null ? (idToVerseKey(executor, khatmaMarkerVerseId) ?? null) : null;
  const placeKey = isHafs ? placeVerseKey : null;
  // Taps come from this riwayah's own regions, so the open ayah's key matches on every riwayah.
  const pressedKey = useReaderSelection(pressedVerseKey);

  // A theme change drops the pictures of the old ink (the paths stay); the idle loads then record the new ones.
  const [ink, setInk] = useState(colors.ink);
  if (ink !== colors.ink) {
    setInk(colors.ink);
    loader.clearPictures();
  }
  // What the rows draw, so the idle loads record those pictures; set before the rows render, which only read them. Not
  // before the column is measured: a guessed geometry would record pictures the list never draws.
  if (measured) {
    loader.configure({
      ink: colors.ink,
      light: colors.onBrandSurface,
      spreadHeight: tall ? spreadUnits : 0,
      tajweed: tajweedPalette,
      zoom,
    });
  }
  // Turning the colours on (or off) changes what the idle loads record: a row whose ink is drawn asks for its colours too.
  useEffect(() => {
    loader.want();
  }, [loader, tajweedPalette]);

  // The recited word's light picture is recorded in idle on its page and the next, before the pill reaches them.
  const recitedPage = useMemo(() => {
    const parts = recitedVerseKey === null ? null : parseVerseKey(recitedVerseKey);
    return parts === null ? null : (reader.pageForAyah(parts.surah, parts.ayah) ?? null);
  }, [reader, recitedVerseKey]);
  const hasRecitedWord = recitedWord !== null;
  useEffect(() => {
    loader.setLightPages(recitedPage === null || !hasRecitedWord ? [] : [recitedPage, recitedPage + 1]);
  }, [hasRecitedWord, loader, recitedPage]);

  // The pages around the viewable ones are loaded in idle slots, nearest first, reaching further in the scroll direction
  // so a fling finds its pages decoded.
  const lastPrefetch = useRef<number | null>(null);
  const prefetchAround = useCallback(
    (page: number) => {
      const scrollStep = lastPrefetch.current !== null && page < lastPrefetch.current ? -1 : 1;
      lastPrefetch.current = page;
      // Same depth as vertical: a horizontal fling crosses pages fast, and a shallow ±1 window showed skeleton mid-swipe.
      const order = [
        page,
        page + scrollStep,
        page - scrollStep,
        page + 2 * scrollStep,
        page + 3 * scrollStep,
        page - 2 * scrollStep,
        page + 4 * scrollStep,
      ];
      loader.prefetch(order.filter((item) => item >= 1 && item <= MUSHAF_PAGE_COUNT));
    },
    [loader],
  );
  // Queued in a layout effect, before the mounted rows subscribe (in their passive effects): the anchor page is the first
  // idle load, its model and its picture together.
  // A size change (rotation) or zoom invalidates every picture: the anchor page is rebuilt first, not last.
  useLayoutEffect(() => {
    if (measured) {
      prefetchAround(anchorPage);
    }
  }, [anchorPage, geometryKey, measured, prefetchAround]);

  const onViewableItemsChanged = useCallback(
    ({ viewableItems }: { viewableItems: { isViewable: boolean; item: number; index: number | null }[] }) => {
      // Anchor / programmatic scrolls already queued their own prefetch; skip while settling so the queue is not replaced.
      if (settling.current) {
        return;
      }
      const visible = viewableItems.filter(
        (token): token is { isViewable: boolean; item: number; index: number } => token.isViewable && token.index !== null,
      );
      if (visible.length === 0) {
        return;
      }
      const primary = visible.reduce((best, token) => (token.index < best.index ? token : best));
      // Prefetch only when the primary page changes: mid-swipe viewability would thrash the idle queue (ADR 0115).
      if (lastPrefetch.current !== primary.item) {
        prefetchAround(primary.item);
      }
      const first = reader.firstAyahOnPage(primary.item);
      if (first !== null) {
        if (!followingRef.current) {
          visiblePage.current = primary.item;
        }
        if (!horizontalPaging) {
          onVisiblePage?.(primary.item, `${first.surah}:${first.ayah}`);
        }
      }
    },
    [horizontalPaging, onVisiblePage, prefetchAround, reader],
  );

  // After a hand scroll ends (ADR 0073): the page under the viewport top, then the first line on it at or below the top.
  const reportTopAyah = useCallback(() => {
    const list = listRef.current;
    if (settling.current || programmatic.current || list === null) {
      return;
    }
    const scrollOffset = list.getAbsoluteLastScrollOffset();
    const firstItem = list.getFirstItemOffset();
    let underPage: number | null = null;
    for (let index = 0; index < pages.length; index += 1) {
      const layout = list.getLayout(index);
      const page = pages[index]!;
      if (layout === undefined) {
        continue;
      }
      const leading = horizontalPaging ? layout.x + firstItem : layout.y + firstItem;
      if (leading <= scrollOffset) {
        underPage = page;
      }
    }
    if (underPage === null) {
      return;
    }
    const first = reader.firstAyahOnPage(underPage);
    let verseKey: string | null;
    if (horizontalPaging) {
      verseKey = first === null ? null : `${first.surah}:${first.ayah}`;
    } else {
      const underIndex = pages.indexOf(underPage);
      const underLayout = underIndex >= 0 ? list.getLayout(underIndex) : undefined;
      const yInPage =
        underLayout === undefined
          ? 0
          : (scrollOffset - (underLayout.y + firstItem + artworkTopIn(underIndex, underPage))) / scaleOf(underPage);
      verseKey = topAyahAt(regionsOf(underPage), yInPage) ?? (first === null ? null : `${first.surah}:${first.ayah}`);
    }
    const parts = verseKey === null ? null : parseVerseKey(verseKey);
    if (verseKey === null || parts === null) {
      return;
    }
    const page = reader.pageForAyah(parts.surah, parts.ayah) ?? underPage;
    visiblePage.current = page;
    onTopAyah?.(page, verseKey);
    if (horizontalPaging) {
      onVisiblePage?.(page, verseKey);
    }
  }, [artworkTopIn, horizontalPaging, onTopAyah, onVisiblePage, pages, reader, regionsOf, scaleOf]);

  // Rows repaint when the marks, the recited word, the ink or the geometry change (FlashList's extraData). A page that
  // loads repaints only its own row (MushafSvgRow).
  const extraData = useMemo(
    () => ({
      colors: colors.ink,
      highlightByVerseKey,
      horizontalPaging,
      khatmaKey,
      pressedKey,
      placeKey,
      recitedVerseKey,
      recitedWord,
      tall,
      zoom,
    }),
  [colors.ink, highlightByVerseKey, horizontalPaging, khatmaKey, pressedKey, placeKey, recitedVerseKey, recitedWord, tall, zoom],
  );

  // The zoomed or spread page of a row: its layout, and its picture per colour (null: the printed page is drawn).
  const zoomedOf = useCallback(
    (page: number) => {
      const layout = layoutOf(page);
      if (layout === null) {
        return null;
      }
      // Only read: the idle load records it (useMushafPageLoader). Until then the row shows its skeleton.
      return { layout, picture: (colour: string) => loader.picture(page, colour) };
    },
    [layoutOf, loader],
  );

  const renderPage = useCallback(
    ({ item: page }: Pick<ListRenderItemInfo<number>, 'item'>) => {
      const first = reader.firstAyahOnPage(page);
      const verse = first === null ? undefined : getVerseByKey(executor, `${first.surah}:${first.ayah}`);
      const juz = verse?.juz ?? 1;
      const { hizb, quarter } = hizbPlace(verse?.rubElHizb ?? 1);
      // A row still showing its skeleton reads no regions, boxes or spread layout (pack reads in render): its idle load
      // builds them. A zoomed skeleton still takes its height from the layout.
      const row = (
        <MushafSvgRow page={page} source={loader} testID={testID ? `${testID}-row-${page}` : undefined}>
          {() => (
            <>
              {page > 1 && !horizontalPaging ? (
                <PageDivider
                  label={t('reader.toolbar.pagePlace', {
                    hizb: formatNumber(hizb, locale),
                    juz: formatNumber(juz, locale),
                    page: formatNumber(page, locale),
                    quarter: formatNumber(quarter, locale),
                  })}
                  testID={testID ? `${testID}-break-${page}` : undefined}
                />
              ) : null}
              <View
                style={
                  boxHeight === null && !zoomedOut
                    ? undefined
                    : { alignItems: zoomedOut ? 'center' : undefined, height: boxHeight ?? undefined, justifyContent: 'center' }
                }
                testID={testID ? `${testID}-frame-${page}` : undefined}
              >
                {loader.error(page) ? (
                  <MushafPageError
                    height={boxHeight ?? pageHeightFor(pageWidth)}
                    onRetry={() => loader.retry(page)}
                    testID={testID ? `${testID}-error-${page}` : undefined}
                    width={pageWidth}
                  />
                ) : (
                  <MushafSvgPage
                    ayahLabel={(region: PageRegionGeometry) => ayahLabelFor({ executor, locale, mushafKey, region, t })}
                    followingVerse={(() => {
                      const pageRegions =
                        loader.model(page) === null ? NO_REGIONS : regionsOf(page);
                      const ids = pageRegions
                        .map((region) => getVerseByKey(executor, region.verseKey)?.id)
                        .filter((id): id is number => id !== undefined);
                      if (ids.length === 0) {
                        return null;
                      }
                      const lastId = Math.max(...ids);
                      return getVerseRange(executor, lastId + 1, lastId + 1)[0] ?? null;
                    })()}
                    highlightByVerseKey={highlightByVerseKey}
                    hizbAyahKeys={loader.hizbAyahKeys(page)}
                    khatmaMarkerVerseKey={khatmaKey}
                    model={loader.model(page)}
                    onOpenAyahActions={onOpenAyahActions}
                    onSelectVerseKey={onSelectVerseKey}
                    onTapPage={onTapPage}
                    page={page}
                    pictureOf={(colour) => loader.picture(page, colour)}
                    placeVerseKey={placeKey}
                    pressedVerseKey={pressedKey}
                    recitedVerseKey={recitedVerseKey}
                    recitedWord={recitedWord}
                    regions={loader.model(page) === null ? NO_REGIONS : regionsOf(page)}
                    skeletonHeight={boxHeight ?? undefined}
                    tajweed={loader.tajweedPicture(page)}
                    testID={testID ? `${testID}-page-${page}` : undefined}
                    width={pageWidth}
                    versesByKey={(() => {
                      const pageRegions =
                        loader.model(page) === null ? NO_REGIONS : regionsOf(page);
                      const map = new Map<
                        string,
                        { id: number; rubElHizb: number; verseKey: string }
                      >();
                      for (const region of pageRegions) {
                        const verse = getVerseByKey(executor, region.verseKey);
                        if (verse !== undefined) {
                          map.set(region.verseKey, verse);
                        }
                      }
                      return map;
                    })()}
                    wordBoxes={loader.model(page) === null ? NO_BOXES : wordBoxesOf(page)}
                    zoomed={loader.model(page) === null && zoom === 1 ? null : zoomedOf(page)}
                  />
                )}
              </View>
            </>
          )}
        </MushafSvgRow>
      );
      // A page taller than the viewport (landscape, a zoom) scrolls up and down inside its own cell.
      return horizontalPaging ? (
        <ScrollView
          contentContainerStyle={{ alignItems: 'center' }}
          scrollsToTop={false}
          showsVerticalScrollIndicator={false}
          style={{ height: viewport ?? undefined, width: listViewportWidth }}
          testID={testID ? `${testID}-pagescroll-${page}` : undefined}
        >
          {row}
        </ScrollView>
      ) : (
        row
      );
    },
    [
      executor,
      highlightByVerseKey,
      horizontalPaging,
      khatmaKey,
      listViewportWidth,
      loader,
      locale,
      mushafKey,
      onOpenAyahActions,
      onSelectVerseKey,
      onTapPage,
      boxHeight,
      pageWidth,
      pressedKey,
      placeKey,
      reader,
      recitedVerseKey,
      recitedWord,
      regionsOf,
      t,
      testID,
      viewport,
      wordBoxesOf,
      zoom,
      zoomedOut,
      zoomedOf,
    ],
  );

  // Vertical keeps side gutters on the list; horizontal puts gutters inside each page cell so paging snaps cleanly.
  const listContentStyle = horizontalPaging
    ? { paddingBottom: contentBottomInset }
    : { paddingBottom: contentBottomInset, paddingHorizontal: theme.space[2] };

  return (
    <View onLayout={onColumnLayout} style={{ flex: 1, paddingBottom: bottomInset, paddingTop: topInset }} testID={testID}>
      <View {...follow.viewportProps} style={{ flex: 1 }}>
        <MushafListBackdrop testID={testID ? `${testID}-backdrop` : undefined} width={pageWidth} />
        {measured ? (
          horizontalPaging ? (
            <MushafPager
              contentContainerStyle={listContentStyle}
              data={pages}
              extraData={extraData}
              initialScrollIndex={anchorPage - 1}
              itemWidth={Math.max(listViewportWidth, 1)}
              keyExtractor={(page) => String(page)}
              onMomentumScrollEnd={reportTopAyah}
              onScrollBeginDrag={() => {
                programmatic.current = false;
                onUserScrollStart?.();
              }}
              onScrollEndDrag={reportTopAyah}
              onViewableItemsChanged={onViewableItemsChanged}
              ref={listRef as unknown as Ref<MushafPagerRef>}
              renderItem={renderPage}
              renderScrollComponent={MushafScrollView}
              viewabilityConfig={VIEWABILITY_HORIZONTAL}
            />
          ) : (
            <FlashList
              contentContainerStyle={listContentStyle}
              data={pages}
              // A page and a half beyond the viewport is mounted ahead, so a fast scroll does not show unrendered space.
              drawDistance={1.5 * (boxHeight ?? pageHeightFor(pageWidth))}
              extraData={extraData}
              keyExtractor={(page) => String(page)}
              maintainVisibleContentPosition={{}}
              onEndReached={() => setPageWindow((current) => extendPageWindow(current, 'end'))}
              onEndReachedThreshold={0.6}
              onMomentumScrollEnd={reportTopAyah}
              onScrollBeginDrag={() => {
                programmatic.current = false;
                onUserScrollStart?.();
              }}
              onScrollEndDrag={reportTopAyah}
              onStartReached={() => {
                if (!settling.current) {
                  setPageWindow((current) => extendPageWindow(current, 'start'));
                }
              }}
              onStartReachedThreshold={0.6}
              onViewableItemsChanged={onViewableItemsChanged}
              viewabilityConfig={VIEWABILITY_VERTICAL}
              ref={listRef}
              renderItem={renderPage}
              renderScrollComponent={MushafScrollView}
              showsVerticalScrollIndicator={false}
            />
          )
        ) : null}
      </View>
    </View>
  );
}
