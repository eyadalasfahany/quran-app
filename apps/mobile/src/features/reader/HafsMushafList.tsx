import { FlashList, type FlashListRef, type ListRenderItemInfo } from '@shopify/flash-list';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type Ref } from 'react';
import { useWindowDimensions, View, type HostInstance } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { openContentDb } from '@/core/db/content/open';
import { useTheme } from '@/core/theme';
import { firstVerseOfPage, pageForVerse } from '@/features/reader/anchor/page';
import type { HighlightColor } from '@/shared/ui';

import { HafsPage } from './components/HafsPage';
import { MushafPager, type MushafPagerRef } from './components/MushafPager';
import { MushafScrollView } from './components/MushafScrollView';
import { listChapters } from './data/chapters';
import { paragraphOf, paragraphWordOffset, type SurahRun } from './mushaf-paragraph';
import { topVisibleVerseKey, type MeasuredRun } from './mushaf-top-ayah';
import { followedTextScreenTop, rowContentTop } from './follow-position';
import { measureWithin } from './measure-within';
import {
  allPagesWindow,
  extendPageWindow,
  pageWindowFrom,
  pagesIn,
  type PageWindow,
} from './page-window';
import type { TextLine } from './word-follow';
import { useReaderSettings } from './settings';
import { useWordFollow } from './useWordFollow';

// Longest the list waits for the opened page to measure before it settles anyway.
const SETTLE_MS = 1500;
// A stable object: a new config each render makes FlashList rebuild its viewability tracking.
const VIEWABILITY = { itemVisiblePercentThreshold: 20 };

// A surah paragraph as the page measured it: its ayahs, its laid-out lines, and the top of its text in the page.
type MeasuredParagraph = { run: SurahRun; lines: readonly TextLine[]; textTop: number };

export type HafsMushafListProps = {
  anchorVerseKey: string;
  fontScale?: number;
  topInset?: number;
  bottomInset?: number;
  // Bottom padding inside the scroll, so the last page line scrolls clear of the reader's mini player bar.
  contentBottomInset?: number;
  /** The ayah the player is reciting; it gets the recited wash and brand marker. */
  recitedVerseKey?: string | null;
  /** The recited word's 1-based position, marked inside the recited ayah. */
  recitedWord?: number | null;
  /** The ayah the reader follows (playing, not dragged away): the word follow-scroll keeps its line in view. */
  followKey?: string | null;
  highlightsByVerseId?: ReadonlyMap<number, HighlightColor>;
  khatmaMarkerVerseId?: number | null;
  /** The reader's place, washed in Mushaf until the first drag or a mode change (ADR 0070). */
  placeVerseKey?: string | null;
  onVisiblePage?: (page: number, verseKey: string) => void;
  /** The ayah at the top of the screen, once a hand scroll ends (ADR 0073). The only report that moves the place. */
  onTopAyah?: (page: number, verseKey: string) => void;
  onSelectVerseKey?: (verseKey: string) => void;
  onOpenAyahActions?: (verseKey: string) => void;
  /** A tap on the page toggles the Mushaf controls (ADR 0104). */
  onTapPage?: () => void;
  /** A drag began: the reader is scrolling by hand, so following pauses. */
  onUserScrollStart?: () => void;
  testID?: string;
};

export function HafsMushafList({
  anchorVerseKey,
  fontScale = 1,
  topInset = 0,
  bottomInset = 0,
  contentBottomInset = 0,
  recitedVerseKey = null,
  recitedWord = null,
  followKey = null,
  highlightsByVerseId,
  khatmaMarkerVerseId = null,
  placeVerseKey = null,
  onVisiblePage,
  onTopAyah,
  onSelectVerseKey,
  onOpenAyahActions,
  onTapPage,
  onUserScrollStart,
  testID,
}: HafsMushafListProps) {
  const theme = useTheme();
  const horizontalPaging = useReaderSettings((state) => state.mushafPageTurn) === 'horizontal';
  const listRef = useRef<FlashListRef<number>>(null);
  const { executor } = useMemo(() => openContentDb(), []);
  const reduceMotion = useReducedMotion();
  const { height: windowHeight, width: windowWidth } = useWindowDimensions();
  // Horizontal paging snaps by the list viewport width — item width must match it (ADR 0115). Gutters live inside the cell.
  const listViewportWidth = Math.max(windowWidth, 1);
  const chapters = useMemo(() => new Map(listChapters(executor).map((chapter) => [chapter.id, chapter])), [executor]);
  const initialPage = pageForVerse(executor, anchorVerseKey) ?? 1;
  const visiblePageRef = useRef(initialPage);

  // The list starts at the opened page, so nothing above it has to be estimated: mushaf pages are far
  // taller than any first estimate, and a jump by estimate lands many pages away. Earlier pages are added
  // as the reader scrolls up, and the list keeps its place while they arrive.
  const [pageWindow, setPageWindow] = useState<PageWindow>(() =>
    horizontalPaging ? allPagesWindow() : pageWindowFrom(initialPage),
  );
  const pages = useMemo(() => pagesIn(pageWindow), [pageWindow]);

  // A surah can start halfway down its page. The ayah the reader opened at stays the focus until that page
  // has measured where the ayah's surah starts; the list then scrolls the rest of the way, and until then it
  // reports no visible page, so a page it passes can't become the saved place.
  const [focusVerseKey, setFocusVerseKey] = useState<string | null>(anchorVerseKey);
  const settlingRef = useRef(true);

  // Settled: visible pages count again, and the pages before the opened one are added (the list keeps its
  // place), so a surah that starts at the top of its page can still be scrolled back from.
  const settle = useCallback(() => {
    if (!settlingRef.current) {
      return;
    }
    settlingRef.current = false;
    setFocusVerseKey(null);
    // Horizontal already holds every page: this is a no-op there (a prepend would shift the visible page).
    setPageWindow((current) => extendPageWindow(current, 'start'));
  }, []);

  // If the opened page never measures (it failed to render), the list still settles.
  useEffect(() => {
    if (focusVerseKey === null) {
      return;
    }
    const timer = setTimeout(settle, SETTLE_MS);
    return () => clearTimeout(timer);
  }, [focusVerseKey, settle]);

  useLayoutEffect(() => {
    const page = pageForVerse(executor, anchorVerseKey);
    if (page === undefined || page === visiblePageRef.current) {
      return;
    }
    visiblePageRef.current = page;
    settlingRef.current = true;
    setFocusVerseKey(anchorVerseKey);
    setPageWindow(horizontalPaging ? allPagesWindow() : pageWindowFrom(page));
    // Horizontal pages are one viewport wide: the page's own offset, so it renders and measures (offset 0 is page 1).
    listRef.current?.scrollToOffset({ animated: false, offset: horizontalPaging ? (page - 1) * listViewportWidth : 0 });
  }, [anchorVerseKey, executor, horizontalPaging, listViewportWidth]);

  const geometryKey = `${horizontalPaging}:${listViewportWidth}`;
  const geometryRef = useRef<string | null>(null);
  useLayoutEffect(() => {
    if (geometryRef.current === geometryKey) {
      return;
    }
    if (geometryRef.current === null) {
      geometryRef.current = geometryKey;
      return;
    }
    geometryRef.current = geometryKey;
    const page = visiblePageRef.current;
    settlingRef.current = true;
    setFocusVerseKey(null);
    setPageWindow(horizontalPaging ? allPagesWindow() : pageWindowFrom(page));
    requestAnimationFrame(() => {
      const list = listRef.current;
      if (list === null) {
        settlingRef.current = false;
        return;
      }
      if (horizontalPaging) {
        const layout0 = list.getLayout(0);
        const layout1 = list.getLayout(1);
        const stride =
          layout0 !== undefined && layout1 !== undefined ? layout1.x - layout0.x : listViewportWidth;
        list.scrollToOffset({ animated: false, offset: (page - 1) * stride });
      } else {
        list.scrollToOffset({ animated: false, offset: 0 });
      }
      requestAnimationFrame(() => {
        settlingRef.current = false;
      });
    });
  }, [geometryKey, horizontalPaging, listViewportWidth]);

  const scrollToFocus = useCallback(
    (page: number, offset: number) => {
      const index = page - pageWindow.from;
      // The page measures while the list is still laying out; a scroll in the same frame is overridden.
      // FlashList holds its position correction until a scroll finishes, so the earlier pages are added only
      // after it has: added during the scroll, they would push the opened page down out of view.
      requestAnimationFrame(() => {
        const list = listRef.current;
        if (list === null || index < 0) {
          requestAnimationFrame(settle);
          return;
        }
        if (horizontalPaging) {
          const layout0 = list.getLayout(0);
          const layout1 = list.getLayout(1);
          const stride =
            layout0 !== undefined && layout1 !== undefined ? layout1.x - layout0.x : listViewportWidth;
          list.scrollToOffset({ animated: false, offset: index * stride });
          requestAnimationFrame(settle);
          return;
        }
        const scrolled =
          offset > 0 ? list.scrollToIndex({ animated: false, index, viewOffset: offset }) : Promise.resolve();
        void Promise.resolve(scrolled).then(() => requestAnimationFrame(settle));
      });
    },
    [horizontalPaging, listViewportWidth, pageWindow.from, settle],
  );
  const focusPage = focusVerseKey === null ? undefined : pageForVerse(executor, focusVerseKey);

  // The paragraph holding the followed ayah is what the word follow-scroll measures; the recited word's offset is
  // counted in that paragraph's text, as the page draws it.
  const followRun = useMemo(
    () => (followKey === null ? null : paragraphOf(executor, followKey)),
    [executor, followKey],
  );
  // Each page's root: the followed paragraph is measured inside its page cell, which shares the list's content (no
  // scroll view between them).
  const pageRoots = useRef(new Map<number, HostInstance>());
  // Each page's measured paragraphs, by the first ayah of each: the top ayah is read from them when a scroll ends
  // (ADR 0073). A page's entry is cleared when the font scale changes, since its lines move then.
  const measuredRuns = useRef(new Map<number, Map<string, MeasuredParagraph>>());
  useEffect(() => {
    measuredRuns.current.clear();
  }, [fontScale]);
  const onRunMeasured = useCallback((page: number, measured: MeasuredParagraph) => {
    const paragraphs = measuredRuns.current.get(page) ?? new Map<string, MeasuredParagraph>();
    paragraphs.set(measured.run[0].verseKey, measured);
    measuredRuns.current.set(page, paragraphs);
  }, []);
  const followPage = followKey === null ? undefined : pageForVerse(executor, followKey);
  const followIndex = followPage === undefined ? -1 : pages.indexOf(followPage);
  const word = useWordFollow({
    bottomInset: contentBottomInset,
    currentOffset: () =>
      typeof listRef.current?.getAbsoluteLastScrollOffset === 'function'
        ? listRef.current.getAbsoluteLastScrollOffset()
        : 0,
    fallbackHeight: Math.max(0, windowHeight - topInset - bottomInset),
    following: followKey !== null,
    // The paragraph's on-screen top: its page row's content top (layout y plus the first item offset), plus the
    // paragraph's offset inside the page cell, minus the scroll offset (the scrollToOffset space).
    measureTextTop: (text, done) => {
      if (horizontalPaging) {
        done(null);
        return;
      }
      const list = listRef.current;
      const root = followPage === undefined ? undefined : pageRoots.current.get(followPage);
      const layout = list !== null && followIndex >= 0 ? list.getLayout(followIndex) : undefined;
      if (list === null || root === undefined || layout === undefined) {
        done(null);
        return;
      }
      const rowTop = rowContentTop(layout.y, list.getFirstItemOffset());
      measureWithin(text, root, (textTopInPage) => {
        done(
          textTopInPage === null
            ? null
            : followedTextScreenTop({
                rowTop,
                scrollOffset: list.getAbsoluteLastScrollOffset(),
                textTopInRow: textTopInPage,
              }),
        );
      });
    },
    offset:
      followRun !== null && followKey !== null && recitedWord !== null
        ? paragraphWordOffset(followRun, followKey, recitedWord)
        : null,
    reduceMotion,
    scrollTo: (offset, animated) => {
      const list = listRef.current;
      if (list === null || typeof list.scrollToOffset !== 'function') {
        return;
      }
      if (horizontalPaging) {
        if (followIndex < 0) {
          return;
        }
        const layout0 = list.getLayout(0);
        const layout1 = list.getLayout(1);
        const stride =
          layout0 !== undefined && layout1 !== undefined ? layout1.x - layout0.x : listViewportWidth;
        list.scrollToOffset({ animated, offset: followIndex * stride });
        return;
      }
      list.scrollToOffset({ animated, offset });
    },
    textKey: followRun === null ? null : followRun[0].verseKey,
  });

  // A page turn to the recited page is a scroll: word checks wait for it to settle, as an ayah scroll does. A layout
  // effect, so the settle is set during the commit, before the page's Text can report its lines.
  useLayoutEffect(() => {
    if (followPage !== undefined) {
      word.noteScroll(true);
    }
  }, [followPage, word]);

  const onViewableItemsChanged = useCallback(
    ({ viewableItems }: { viewableItems: { isViewable: boolean; item: number; index: number | null }[] }) => {
      const viewable = viewableItems.filter(
        (token): token is { isViewable: boolean; item: number; index: number } =>
          token.isViewable && token.index !== null,
      );
      if (viewable.length === 0 || settlingRef.current) {
        return;
      }
      const primary = viewable.reduce((best, token) => (token.index < best.index ? token : best));
      visiblePageRef.current = primary.item;
      if (horizontalPaging) {
        return;
      }
      const verseKey = firstVerseOfPage(executor, primary.item);
      if (verseKey !== undefined) {
        onVisiblePage?.(primary.item, verseKey);
      }
    },
    [executor, horizontalPaging, onVisiblePage],
  );

  // A hand scroll has ended: the ayah at the top of the screen is the place (ADR 0073). The page is set before the
  // report, so the anchor change it causes lands on the same page and the list does not jump.
  const reportTopAyah = useCallback(() => {
    const list = listRef.current;
    if (settlingRef.current || list === null) {
      return;
    }
    const firstItem = typeof list.getFirstItemOffset === 'function' ? list.getFirstItemOffset() : 0;
    const scrollOffset = typeof list.getAbsoluteLastScrollOffset === 'function' ? list.getAbsoluteLastScrollOffset() : 0;

    if (horizontalPaging) {
      let underPage: number | null = null;
      for (let index = 0; index < pages.length; index += 1) {
        const layout = typeof list.getLayout === 'function' ? list.getLayout(index) : undefined;
        if (layout === undefined) {
          continue;
        }
        const leading = layout.x + firstItem;
        if (leading <= scrollOffset) {
          underPage = pages[index]!;
        }
      }
      if (underPage === null) {
        return;
      }
      const runs: MeasuredRun[] = [];
      const paragraphs = measuredRuns.current.get(underPage);
      const index = pages.indexOf(underPage);
      const layout = index >= 0 && typeof list.getLayout === 'function' ? list.getLayout(index) : undefined;
      if (paragraphs !== undefined && layout !== undefined) {
        const rowTop = rowContentTop(layout.y, firstItem);
        for (const paragraph of paragraphs.values()) {
          runs.push({
            lines: paragraph.lines,
            run: paragraph.run,
            screenTop: rowTop + paragraph.textTop,
          });
        }
      }
      const verseKey = topVisibleVerseKey(runs) ?? firstVerseOfPage(executor, underPage);
      if (verseKey === undefined) {
        return;
      }
      const page = pageForVerse(executor, verseKey);
      if (page === undefined) {
        return;
      }
      visiblePageRef.current = page;
      onTopAyah?.(page, verseKey);
      onVisiblePage?.(page, verseKey);
      return;
    }

    const runs: MeasuredRun[] = [];
    for (const [page, paragraphs] of measuredRuns.current) {
      const index = pages.indexOf(page);
      const layout = index < 0 || typeof list.getLayout !== 'function' ? undefined : list.getLayout(index);
      if (layout === undefined) {
        continue;
      }
      const rowTop = rowContentTop(layout.y, firstItem);
      for (const paragraph of paragraphs.values()) {
        runs.push({
          lines: paragraph.lines,
          run: paragraph.run,
          screenTop: followedTextScreenTop({ rowTop, scrollOffset, textTopInRow: paragraph.textTop }),
        });
      }
    }
    const verseKey = topVisibleVerseKey(runs) ?? firstVerseOfPage(executor, visiblePageRef.current);
    if (verseKey === undefined) {
      return;
    }
    const page = pageForVerse(executor, verseKey);
    if (page === undefined) {
      return;
    }
    visiblePageRef.current = page;
    onTopAyah?.(page, verseKey);
  }, [executor, horizontalPaging, onTopAyah, onVisiblePage, pages]);

  // FlashList repaints pages only when data or extraData changes; renderPage reads these from props.
  const pageExtraData = useMemo(
    () => ({
      focusVerseKey,
      followKey,
      highlightsByVerseId,
      horizontalPaging,
      khatmaMarkerVerseId,
      placeVerseKey,
      recitedVerseKey,
      recitedWord,
    }),
    [focusVerseKey, followKey, highlightsByVerseId, horizontalPaging, khatmaMarkerVerseId, placeVerseKey, recitedVerseKey, recitedWord],
  );

  const renderPage = useCallback(
    ({ item: page }: Pick<ListRenderItemInfo<number>, 'item'>) => (
      <View
        style={
          horizontalPaging
            ? { overflow: 'hidden', paddingHorizontal: theme.space[2], width: listViewportWidth }
            : undefined
        }
      >
      <HafsPage
        chapters={chapters}
        executor={executor}
        focusVerseKey={page === focusPage ? focusVerseKey : null}
        follow={word}
        followKey={followKey}
        fontScale={fontScale}
        highlightsByVerseId={highlightsByVerseId}
        khatmaMarkerVerseId={khatmaMarkerVerseId}
        onFocusOffset={scrollToFocus}
        onRootNode={(node) => {
          // The ref callback runs with null on every re-render of the page, so the page's measured lines stay here:
          // they are valid while the font scale is the same (see the effect above).
          if (node === null) {
            pageRoots.current.delete(page);
          } else {
            pageRoots.current.set(page, node);
          }
        }}
        onRunMeasured={onRunMeasured}
        onOpenAyahActions={onOpenAyahActions}
        onSelectVerseKey={onSelectVerseKey}
        onTapPage={onTapPage}
        page={page}
        placeVerseKey={placeVerseKey}
        recitedVerseKey={recitedVerseKey}
        recitedWord={recitedWord}
        testID={testID}
      />
      </View>
    ),
    [
      chapters,
      executor,
      focusPage,
      focusVerseKey,
      followKey,
      fontScale,
      horizontalPaging,
      listViewportWidth,
      word,
      highlightsByVerseId,
      khatmaMarkerVerseId,
      onOpenAyahActions,
      onRunMeasured,
      onSelectVerseKey,
      onTapPage,
      placeVerseKey,
      recitedVerseKey,
      recitedWord,
      scrollToFocus,
      testID,
      theme.space,
    ],
  );

  const listContentStyle = horizontalPaging
    ? { paddingBottom: contentBottomInset }
    : { paddingBottom: contentBottomInset, paddingHorizontal: theme.space[2] };

  return (
    <View style={{ flex: 1, paddingBottom: bottomInset, paddingTop: topInset }} testID={testID}>
      <View {...word.viewportProps} style={{ flex: 1 }}>
        {horizontalPaging ? (
          <MushafPager
            contentContainerStyle={listContentStyle}
            data={pages}
            extraData={pageExtraData}
            initialScrollIndex={initialPage - 1}
            itemWidth={listViewportWidth}
            keyExtractor={(page) => String(page)}
            onMomentumScrollEnd={reportTopAyah}
            onScrollBeginDrag={onUserScrollStart}
            onScrollEndDrag={reportTopAyah}
            onViewableItemsChanged={onViewableItemsChanged}
            ref={listRef as unknown as Ref<MushafPagerRef>}
            renderItem={renderPage}
            renderScrollComponent={MushafScrollView}
            viewabilityConfig={VIEWABILITY}
          />
        ) : (
          <FlashList
            contentContainerStyle={listContentStyle}
            data={pages}
            extraData={pageExtraData}
            keyExtractor={(page) => String(page)}
            maintainVisibleContentPosition={{}}
            onEndReached={() => setPageWindow((current) => extendPageWindow(current, 'end'))}
            onEndReachedThreshold={0.6}
            onMomentumScrollEnd={reportTopAyah}
            onScrollBeginDrag={onUserScrollStart}
            onScrollEndDrag={reportTopAyah}
            onStartReached={() => {
              if (!settlingRef.current) {
                setPageWindow((current) => extendPageWindow(current, 'start'));
              }
            }}
            onStartReachedThreshold={0.6}
            onViewableItemsChanged={onViewableItemsChanged}
            ref={listRef}
            renderItem={renderPage}
            renderScrollComponent={MushafScrollView}
            showsVerticalScrollIndicator={false}
            viewabilityConfig={VIEWABILITY}
          />
        )}
      </View>
    </View>
  );
}
