import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { useReducedMotion } from 'react-native-reanimated';
import { StyleSheet } from 'react-native';
import type { SvgMushafPackReader } from '@/core/mushaf-pack';
import { tajweedColorNames } from '@quran/design-tokens';
import { storage, storageKeys } from '@/core/storage/mmkv';
import { ThemeProvider, themes } from '@/core/theme';
import { flatStyle, renderUi } from '../../../jest/render-ui';
import { resetReaderSelection, useReaderSelection } from './selection';
import { resetSkiaCalls, skiaCalls } from '../../../jest/skia-mock';
import { tqpBlobFor } from './mushaf-svg/__fixtures__/tqp/blob';
import { resetReaderSettingsStore, useReaderSettings } from './settings';
import { MushafSvgList, type MushafSvgListProps } from './MushafSvgList';
import { MUSHAF_FRAME_SIDE, pageHeightFor, pageWidthFor, scaleFor, SHORT_WINDOW_PAGE_STRETCH } from './mushaf-svg/page-layout';

jest.mock('@shopify/react-native-skia', () => jest.requireActual('../../../jest/skia-mock'));

jest.mock('@shopify/flash-list', () => {
  const React = jest.requireActual<typeof import('react')>('react');
  const { ScrollView } = jest.requireActual<typeof import('react-native')>('react-native');
  const FlashList = React.forwardRef(
    (
      {
        data,
        renderItem,
        initialScrollIndex,
        ...rest
      }: { data?: number[]; renderItem: (info: { item: number; index: number }) => React.ReactNode; initialScrollIndex?: number },
      ref: React.Ref<unknown>,
    ) => {
      React.useEffect(() => {
        mockList.props = rest;
      });
      React.useImperativeHandle(ref, () => ({
        getAbsoluteLastScrollOffset: () => mockList.currentOffset,
        getFirstItemOffset: () => 0,
        getLayout: (index: number) => ({
          height: mockList.itemHeight,
          width: mockList.itemWidth,
          x: index * mockList.itemWidth,
          y: index * mockList.itemHeight,
        }),
        scrollToIndex: (options: { index: number; viewOffset?: number; animated?: boolean }) => {
          mockList.indexCalls.push(options);
          return Promise.resolve();
        },
        scrollToOffset: (options: { offset: number; animated?: boolean }) => {
          mockList.offsetCalls.push(options);
        },
      }));
      return (
        <ScrollView {...rest}>
          {/* Like FlashList, only a few rows around the opened one mount (horizontal holds all 604 pages). */}
          {data
            ?.map((item, index) => ({ index, item }))
            .filter(({ index }) =>
              // Within the loader's 12-page cache, as FlashList's draw distance is on a device.
              initialScrollIndex === undefined
                ? true
                : index >= initialScrollIndex - 2 && index < initialScrollIndex + 6,
            )
            .map(({ item, index }) => (
              <ScrollView key={item}>{renderItem({ index, item })}</ScrollView>
            ))}
        </ScrollView>
      );
    },
  );
  FlashList.displayName = 'FlashList';
  return { FlashList };
});
// Horizontal paging uses MushafPager (a FlatList with fixed page widths): the same recording list stands in for it.
jest.mock('./components/MushafPager', () => ({
  MushafPager: jest.requireMock<{ FlashList: unknown }>('@shopify/flash-list').FlashList,
}));

const mockInsets = { value: { bottom: 0, left: 0, right: 0, top: 0 } };
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => mockInsets.value }));

jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ fontScale: 1, height: mockWidth.height, scale: 1, width: mockWidth.value }),
}));

jest.mock('react-native-reanimated', () => {
  const actual = jest.requireActual<typeof import('react-native-reanimated')>('react-native-reanimated');
  return { ...actual, __esModule: true, default: actual.default, useReducedMotion: jest.fn(() => false) };
});

// The loader's configure calls are recorded: a guessed geometry must never reach it.
// The installed tajweed pack: none unless a test sets one (the palette is only given with a reader).
const mockTajweed: { reader: unknown } = { reader: null };
jest.mock('@/core/mushaf-pack', () => ({
  ...jest.requireActual('@/core/mushaf-pack'),
  useSvgMushafTajweedPack: () => mockTajweed.reader,
}));

const mockConfigure = jest.fn();
const mockPrefetch = jest.fn();
const mockPrefetchLayouts = jest.fn();
jest.mock('./mushaf-svg/useMushafPageLoader', () => {
  const actual = jest.requireActual<typeof import('./mushaf-svg/useMushafPageLoader')>('./mushaf-svg/useMushafPageLoader');
  const { useMemo } = jest.requireActual<typeof import('react')>('react');
  return {
    ...actual,
    useMushafPageLoader: (...args: Parameters<typeof actual.useMushafPageLoader>) => {
      const loader = actual.useMushafPageLoader(...args);
      return useMemo(
        () => ({
          ...loader,
          configure: (view: Parameters<typeof loader.configure>[0]) => {
            mockConfigure(view);
            loader.configure(view);
          },
          prefetch: (pages: Parameters<typeof loader.prefetch>[0]) => {
            mockPrefetch(pages);
            loader.prefetch(pages);
          },
          prefetchLayouts: (pages: Parameters<typeof loader.prefetchLayouts>[0], zoom: number) => {
            mockPrefetchLayouts(pages, zoom);
            loader.prefetchLayouts(pages, zoom);
          },
        }),
        [loader],
      );
    },
  };
});

jest.mock('@/core/db/content/open', () => ({ openContentDb: () => ({ db: {}, executor: {} }) }));

jest.mock('./data/verses', () => ({
  getVerseByKey: (_db: unknown, key: string) => ({
    id: 1,
    juz: 3,
    page: 11,
    rubElHizb: 20,
    textUthmani: 'نص تجريبي',
    verseKey: key,
  }),
  getVerseRange: () => [],
  idToVerseKey: (_db: unknown, id: number) => `2:${id}`,
}));

jest.mock('./data/chapters', () => ({
  chapterDisplayName: (chapter: { nameArabic: string }) => chapter.nameArabic,
  getChapter: () => ({ id: 2, nameArabic: 'اسم تجريبي', nameSimple: 'Test', versesCount: 3 }),
}));

const mockList: {
  props: Record<string, (...args: unknown[]) => void>;
  currentOffset: number;
  itemHeight: number;
  itemWidth: number;
  indexCalls: { index: number; viewOffset?: number; animated?: boolean }[];
  offsetCalls: { offset: number; animated?: boolean }[];
} = { currentOffset: 0, indexCalls: [], itemHeight: 600, itemWidth: 374, offsetCalls: [], props: {} };

const mockWidth = { height: 844, value: 390 };


// Content lookups are stubs: placeholder text, and a verse row whose `page` (11) must never decide the page.





// Placeholder pack: each page is one moveto and a close (a TQP1 blob); the regions are placeholder rectangles in page units.
const good = (page: number) => tqpBlobFor([0, 4], [page, 0]);
const RECT = (y0: number, y1: number) => `M 0 ${y0} L 100 ${y0} L 100 ${y1} L 0 ${y1} Z`;

const pageState = {
  boxes: [] as { ayah: number; line: number; position: number; surah: number; x0: number; x1: number; y0: number; y1: number }[],
  contours: false,
  corrupt: new Set<number>(),
};

function fakeReader(): SvgMushafPackReader {
  return {
    contourBlocksForPage: () => [],
    firstAyahOnPage: (page: number) => (page === 12 ? { ayah: 1, surah: 2 } : page === 13 ? { ayah: 2, surah: 2 } : { ayah: 1, surah: 1 }),
    getPage: (page: number) => (pageState.corrupt.has(page) ? { blob: new Uint8Array([1, 2, 3]), origin: { x: 0, y: 0 } } : { blob: good(page), origin: { x: 0, y: 0 } }),
    pageCount: 604,
    pageForAyah: (surah: number, ayah: number) => (surah === 2 && (ayah === 1 || ayah === 2) ? 12 : surah === 1 && ayah === 1 ? 1 : null),
    regionsForPage: (page: number) =>
      page === 12
        ? [
            { ayah: 1, labelX: 1, labelY: 1, polygon: RECT(0, 10), surah: 2 },
            { ayah: 2, labelX: 1, labelY: 1, polygon: RECT(20, 30), surah: 2 },
          ]
        : [{ ayah: 1, labelX: 1, labelY: 1, polygon: RECT(0, 10), surah: 1 }],
    get hasWordContours() {
      return pageState.contours;
    },
    wordBoxesForPage: () => pageState.boxes,
    wordContoursForPage: () => pageState.boxes.map((box) => ({ ayah: box.ayah, count: 1, first: 0, loose: false, position: box.position, surah: box.surah })),
  } as unknown as SvgMushafPackReader;
}

/** Renders the list, then lays its column out (the window by default), as the device does on the first layout pass. */
async function open(
  ui: ReactElement,
  options?: Parameters<typeof renderUi>[1],
  layout: { height: number; width: number } = { height: 844, width: mockWidth.value },
) {
  const view = await renderUi(ui, options);
  await act(async () => {
    fireEvent(view.getByTestId('list'), 'layout', { nativeEvent: { layout: { ...layout, x: 0, y: 0 } } });
  });
  return view;
}

const artworkTop = (width: number) => mockList.itemHeight - pageHeightFor(width) - MUSHAF_FRAME_SIDE;

function list(overrides: Partial<MushafSvgListProps> = {}) {
  return (
    <MushafSvgList
      anchorVerseKey="2:1"
      mushafKey="hafs"
      onOpenAyahActions={jest.fn()}
      onSelectVerseKey={jest.fn()}
      reader={fakeReader()}
      testID="list"
      {...overrides}
    />
  );
}

beforeEach(() => {
  storage.remove(storageKeys.readerSettings);
  resetReaderSettingsStore();
  useReaderSettings.getState().setMushafPageTurn('vertical');
  mockList.currentOffset = 0;
  mockList.indexCalls.length = 0;
  mockList.offsetCalls.length = 0;
  mockList.itemHeight = 600;
  mockList.itemWidth = 374;
  mockList.props = {};
  mockConfigure.mockClear();
  mockPrefetch.mockClear();
  mockWidth.value = 390;
  mockWidth.height = 844;
  mockInsets.value = { bottom: 0, left: 0, right: 0, top: 0 };
  pageState.boxes = [];
  pageState.contours = false;
  pageState.corrupt = new Set();
  jest.mocked(useReducedMotion).mockReturnValue(false);
  // Idle slots run at once in these tests, so a page is loaded as soon as it is asked for.
  globalThis.requestIdleCallback = ((task: () => void) => {
    task();
    return 0;
  }) as unknown as typeof requestIdleCallback;
  resetSkiaCalls();
});

describe('MushafSvgList', () => {
  it('enables horizontal paging when mushafPageTurn is horizontal', async () => {
    useReaderSettings.getState().setMushafPageTurn('horizontal');
    await open(list({ anchorVerseKey: '2:1' }));
    // MushafPager (fixed page widths, its own paging) stands in for FlashList; it opens on the anchor's page (12).
    expect(mockList.props.itemWidth).toBe(390);
    expect(screen.getByTestId('list-page-12')).toBeTruthy();
    expect(screen.queryByTestId('list-page-1')).toBeNull();
    // Side gutters live inside each page cell so paging snaps to the full viewport width.
    const contentContainerStyle = (mockList.props as { contentContainerStyle?: { paddingBottom: unknown; paddingHorizontal?: unknown } })
      .contentContainerStyle;
    expect(contentContainerStyle).toEqual({ paddingBottom: expect.any(Number) });
    expect(contentContainerStyle?.paddingHorizontal).toBeUndefined();
    expect(screen.queryByTestId('list-break-12')).toBeNull();
  });

  it('scrolls a horizontal page up and down inside its own viewport-tall cell', async () => {
    useReaderSettings.getState().setMushafPageTurn('horizontal');
    await open(list({ anchorVerseKey: '2:1' }), undefined, { height: 400, width: 390 });
    const cell = screen.getByTestId('list-pagescroll-12');
    expect(StyleSheet.flatten(cell.props.style)).toMatchObject({ height: 400, width: 390 });
  });

  it('lays out only the pages around the visible one when zoomed in horizontal paging', async () => {
    useReaderSettings.getState().setMushafPageTurn('horizontal');
    mockPrefetchLayouts.mockClear();
    await open(list({ anchorVerseKey: '2:1', zoom: 2 }));
    await waitFor(() => expect(mockPrefetchLayouts).toHaveBeenCalled());
    const pages = mockPrefetchLayouts.mock.calls.at(-1)![0] as number[];
    expect(pages).toEqual([9, 10, 11, 12, 13, 14, 15]);
  });

  it('rebuilds the anchor page first after a rotation', async () => {
    const view = await open(list({ anchorVerseKey: '2:1' }));
    mockPrefetch.mockClear();
    await act(async () => {
      fireEvent(view.getByTestId('list'), 'layout', { nativeEvent: { layout: { height: 390, width: 844, x: 0, y: 0 } } });
    });
    expect(mockPrefetch).toHaveBeenCalled();
    expect((mockPrefetch.mock.calls.at(-1)![0] as number[])[0]).toBe(12);
  });

  it('prefetches the same depth as vertical when the horizontal primary page changes', async () => {
    useReaderSettings.getState().setMushafPageTurn('horizontal');
    await open(list({ anchorVerseKey: '2:1' }));
    await waitFor(() => expect(mockList.offsetCalls.length).toBeGreaterThan(0));
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 500));
    });
    mockPrefetch.mockClear();
    // Same primary page again: no queue replace (avoids thrash during a snap).
    await act(async () => {
      mockList.props.onViewableItemsChanged?.({
        viewableItems: [{ index: 0, isViewable: true, item: 12 }],
      });
    });
    expect(mockPrefetch).not.toHaveBeenCalled();
    // A new primary page: same directional depth as vertical (device: ±1 left skeleton mid-swipe).
    await act(async () => {
      mockList.props.onViewableItemsChanged?.({
        viewableItems: [{ index: 1, isViewable: true, item: 13 }],
      });
    });
    expect(mockPrefetch).toHaveBeenCalledWith([13, 14, 12, 15, 16, 11, 17]);
  });

  it('reports onVisiblePage only after a horizontal scroll settles, not while swiping', async () => {
    useReaderSettings.getState().setMushafPageTurn('horizontal');
    const onVisiblePage = jest.fn();
    const onTopAyah = jest.fn();
    await open(list({ anchorVerseKey: '2:1', onTopAyah, onVisiblePage }));
    await waitFor(() => expect(mockList.offsetCalls.length).toBeGreaterThan(0));
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 500));
    });
    onVisiblePage.mockClear();
    onTopAyah.mockClear();
    await act(async () => {
      mockList.props.onViewableItemsChanged?.({
        viewableItems: [
          { index: 0, isViewable: true, item: 12 },
          { index: 1, isViewable: true, item: 13 },
        ],
      });
    });
    expect(onVisiblePage).not.toHaveBeenCalled();
    // Horizontal holds every page from page 1: the next page (13) starts 12 widths in.
    mockList.currentOffset = 12 * mockList.itemWidth;
    await act(async () => {
      mockList.props.onScrollEndDrag?.();
    });
    expect(onTopAyah).toHaveBeenCalledWith(12, '2:2'); // the fake reader puts 2:2 on page 12
    expect(onVisiblePage).toHaveBeenCalledWith(12, '2:2');
  });

  it('opens on the page the pack says the anchor ayah starts on, and draws the pages around it', async () => {
    await open(list({ anchorVerseKey: '2:2' }));
    expect(screen.getByTestId('list-page-12')).toBeTruthy();
    expect(screen.queryByTestId('list-page-11')).toBeNull();
    // The content's page (11) never decides the page: the divider of page 12 carries the pack's juz and page.
    expect(screen.getByTestId('list-break-12')).toBeTruthy();
    expect(screen.queryByTestId('list-break-1')).toBeNull();
  });

  it('scrolls the anchor line to the top of the screen: the artwork top plus the line inside the page', async () => {
    await open(list({ anchorVerseKey: '2:2' }));
    await waitFor(() => expect(mockList.indexCalls.length).toBeGreaterThan(0));
    const scale = scaleFor(pageWidthFor(390, 2 * 8 + 2 * MUSHAF_FRAME_SIDE));
    expect(mockList.indexCalls[0]).toEqual({ animated: false, index: 0, viewOffset: artworkTop(pageWidthFor(390, 2 * 8 + 2 * MUSHAF_FRAME_SIDE)) + 20 * scale });
  });

  it('scrolls a surah start to the page top', async () => {
    await open(list({ anchorVerseKey: '2:1' }));
    await waitFor(() => expect(mockList.indexCalls.length).toBeGreaterThan(0));
    expect(mockList.indexCalls[0]!.viewOffset).toBeCloseTo(artworkTop(pageWidthFor(390, 2 * 8 + 2 * MUSHAF_FRAME_SIDE)), 6);
  });

  it('reports the first ayah on the visible page after a horizontal hand scroll', async () => {
    useReaderSettings.getState().setMushafPageTurn('horizontal');
    const onTopAyah = jest.fn();
    const onUserScrollStart = jest.fn();
    await open(list({ anchorVerseKey: '2:1', onTopAyah, onUserScrollStart }));
    await waitFor(() => expect(mockList.offsetCalls.length).toBeGreaterThan(0));
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 500));
    });
    // Horizontal holds every page from page 1: the next page (13) starts 12 widths in.
    // A swipe counts the page it leaves (ADR 0135), so its start is reported too.
    await act(async () => {
      mockList.props.onScrollBeginDrag?.();
    });
    expect(onUserScrollStart).toHaveBeenCalledTimes(1);
    mockList.currentOffset = 12 * mockList.itemWidth;
    await act(async () => {
      mockList.props.onScrollEndDrag?.();
    });
    expect(onTopAyah).toHaveBeenCalledWith(12, '2:2'); // the fake reader puts 2:2 on page 12
  });

  it('jumps to the recited page horizontally when follow needs a scroll', async () => {
    useReaderSettings.getState().setMushafPageTurn('horizontal');
    const base = fakeReader();
    const reader = {
      ...base,
      pageForAyah: (surah: number, ayah: number) => (surah === 2 && ayah === 3 ? 13 : base.pageForAyah(surah, ayah)),
      regionsForPage: (page: number) =>
        page === 13
          ? [{ ayah: 3, labelX: 1, labelY: 1, polygon: RECT(100, 110), surah: 2 }]
          : base.regionsForPage(page),
    } as SvgMushafPackReader;
    pageState.boxes = [{ ayah: 3, line: 1, position: 1, surah: 2, x0: 0, x1: 10, y0: 700, y1: 710 }];
    const view = await open(
      list({ anchorVerseKey: '2:1', followKey: '2:1', reader, recitedVerseKey: '2:1', recitedWord: 1 }),
    );
    await waitFor(() => expect(mockList.offsetCalls.length + mockList.indexCalls.length).toBeGreaterThan(0));
    mockList.offsetCalls.length = 0;
    await act(async () => {
      view.rerender(
        <ThemeProvider name="light">
          {list({ anchorVerseKey: '2:3', followKey: '2:3', reader, recitedVerseKey: '2:3', recitedWord: 1 })}
        </ThemeProvider>,
      );
    });
    await waitFor(() => expect(mockList.offsetCalls.length).toBeGreaterThan(0));
    expect(mockList.offsetCalls[0]).toEqual({ animated: true, offset: 12 * mockList.itemWidth }); // page 13, from page 1
  });

  it('reports the top ayah after a hand scroll ends, and ignores a programmatic scroll', async () => {
    const onTopAyah = jest.fn();
    await open(list({ anchorVerseKey: '2:1', onTopAyah }));
    await waitFor(() => expect(mockList.indexCalls.length).toBeGreaterThan(0));
    const width = pageWidthFor(390, 2 * 8 + 2 * MUSHAF_FRAME_SIDE);
    // Right after the anchor scroll, the report is still the list's own scroll.
    mockList.currentOffset = artworkTop(width) + 15 * scaleFor(width);
    await act(async () => {
      mockList.props.onScrollEndDrag?.();
    });
    expect(onTopAyah).not.toHaveBeenCalled();
    await new Promise((resolve) => setTimeout(resolve, 500));
    await act(async () => {
      mockList.props.onScrollEndDrag?.();
    });
    // 15 page units down: the first line at or below it is ayah 2 (20 to 30).
    expect(onTopAyah).toHaveBeenLastCalledWith(12, '2:2');
  });

  it('follows the recited word off the comfort band with a capped scroll, animated unless Reduce Motion', async () => {
    const width = pageWidthFor(390, 2 * 8 + 2 * MUSHAF_FRAME_SIDE);
    const scale = scaleFor(width);
    pageState.boxes = [{ ayah: 1, line: 1, position: 1, surah: 2, x0: 0, x1: 10, y0: 700, y1: 710 }];
    await open(list({ anchorVerseKey: '2:1', followKey: '2:1', recitedVerseKey: '2:1', recitedWord: 1 }));
    await waitFor(() => expect(mockList.offsetCalls.length).toBeGreaterThan(0));
    const lineTop = artworkTop(width) + 700 * scale;
    const fallback = 844;
    expect(mockList.offsetCalls[0]!.offset).toBeCloseTo(lineTop - fallback / 3, 4);
    expect(mockList.offsetCalls[0]!.animated).toBe(true);
  });

  it('does not scroll the follow when the line is inside the comfort band, nor when not following', async () => {
    pageState.boxes = [{ ayah: 1, line: 1, position: 1, surah: 2, x0: 0, x1: 10, y0: 100, y1: 110 }];
    await open(list({ anchorVerseKey: '2:1', followKey: '2:1', recitedVerseKey: '2:1', recitedWord: 1 }));
    await waitFor(() => expect(mockList.indexCalls.length).toBeGreaterThan(0));
    expect(mockList.offsetCalls).toHaveLength(0);
    pageState.boxes = [{ ayah: 1, line: 1, position: 1, surah: 2, x0: 0, x1: 10, y0: 700, y1: 710 }];
    await open(list({ anchorVerseKey: '2:1', followKey: null, recitedVerseKey: '2:1', recitedWord: 1 }));
    expect(mockList.offsetCalls).toHaveLength(0);
  });

  it('under Reduce Motion, the follow scroll is not animated', async () => {
    jest.mocked(useReducedMotion).mockReturnValue(true);
    pageState.boxes = [{ ayah: 1, line: 1, position: 1, surah: 2, x0: 0, x1: 10, y0: 700, y1: 710 }];
    await open(list({ anchorVerseKey: '2:1', followKey: '2:1', recitedVerseKey: '2:1', recitedWord: 1 }));
    await waitFor(() => expect(mockList.offsetCalls.length).toBeGreaterThan(0));
    expect(mockList.offsetCalls[0]!.animated).toBe(false);
  });

  it('while following, a surah that starts low on its page anchors on its first line, not the page top', async () => {
    const width = pageWidthFor(390, 2 * 8 + 2 * MUSHAF_FRAME_SIDE);
    const base = fakeReader();
    const reader = {
      ...base,
      regionsForPage: (page: number) =>
        page === 12 ? [{ ayah: 1, labelX: 1, labelY: 1, polygon: RECT(300, 310), surah: 2 }] : base.regionsForPage(page),
    } as SvgMushafPackReader;
    await open(list({ anchorVerseKey: '2:1', followKey: '2:1', reader, recitedVerseKey: '2:1' }));
    await waitFor(() => expect(mockList.indexCalls.length).toBeGreaterThan(0));
    expect(mockList.indexCalls[0]!.viewOffset).toBeCloseTo(artworkTop(width) + 300 * scaleFor(width) - 844 / 3, 4);
  });

  describe('a recitation entering the next page (in the same window)', () => {
    const width = pageWidthFor(390, 2 * 8 + 2 * MUSHAF_FRAME_SIDE);
    const scale = scaleFor(width);
    const base = fakeReader();
    // Ayahs 3 and 4 are on page 13, the page after the one being recited; ayah 4 is low on it.
    const reader = {
      ...base,
      pageForAyah: (surah: number, ayah: number) => (surah === 2 && (ayah === 3 || ayah === 4) ? 13 : base.pageForAyah(surah, ayah)),
      regionsForPage: (page: number) =>
        page === 13
          ? [
              { ayah: 3, labelX: 1, labelY: 1, polygon: RECT(100, 110), surah: 2 },
              { ayah: 4, labelX: 1, labelY: 1, polygon: RECT(500, 510), surah: 2 },
            ]
          : base.regionsForPage(page),
    } as SvgMushafPackReader;
    const following = (key: string, followKey: string | null = key) =>
      list({ anchorVerseKey: key, followKey, onTopAyah: onTopAyahMock, reader, recitedVerseKey: key, recitedWord: 1 });
    const onTopAyahMock = jest.fn();
    const wait = (ms: number) =>
      act(async () => {
        await new Promise((resolve) => setTimeout(resolve, ms));
      });

    /** Follows ayah 2 on page 12, then ayah 3 on page 13, and lands where the scroll went. */
    async function enterPage13() {
      onTopAyahMock.mockClear();
      pageState.boxes = [
        { ayah: 2, line: 2, position: 1, surah: 2, x0: 0, x1: 10, y0: 20, y1: 30 },
        { ayah: 3, line: 4, position: 1, surah: 2, x0: 0, x1: 10, y0: 100, y1: 110 },
        { ayah: 4, line: 14, position: 1, surah: 2, x0: 0, x1: 10, y0: 500, y1: 510 },
      ];
      const view = await open(following('2:2'));
      await waitFor(() => expect(mockList.indexCalls.length).toBeGreaterThan(0));
      await wait(500);
      mockList.indexCalls.length = 0;
      mockList.offsetCalls.length = 0;
      // The end of page 12 is on screen; page 13 (index 1) is the next row of the same window.
      mockList.currentOffset = 200;
      await act(async () => view.rerender(<ThemeProvider name="light">{following('2:3')}</ThemeProvider>));
      // No follow scroll from geometry the page scroll is about to change.
      expect(mockList.offsetCalls).toHaveLength(0);
      await waitFor(() => expect(mockList.indexCalls).toHaveLength(1));
      const call = mockList.indexCalls[0]!;
      mockList.currentOffset = 600 + call.viewOffset!;
      await wait(600);
      // Page 12 still shows above the landed line, as the list reports.
      await act(async () => {
        mockList.props.onViewableItemsChanged?.({
          viewableItems: [
            { index: 0, isViewable: true, item: 12 },
            { index: 1, isViewable: true, item: 13 },
          ],
        });
      });
      return { call, view };
    }

    it('keeps the window and lands the line where the follow keeps it, with one scroll', async () => {
      const { call } = await enterPage13();
      // Not rebuilt: page 12 stays, so nothing jumps.
      expect(screen.getByTestId('list-page-12')).toBeTruthy();
      expect(call.index).toBe(1);
      expect(call.animated).toBe(true);
      expect(call.viewOffset).toBeCloseTo(artworkTop(width) + 100 * scale - 844 / 3, 4);
      // The line already sits in the comfort band: no second scroll.
      expect(mockList.offsetCalls).toHaveLength(0);
    });

    it('follows the next ayah on the same page with the follow alone, though page 12 still shows', async () => {
      const { view } = await enterPage13();
      mockList.indexCalls.length = 0;
      await act(async () => view.rerender(<ThemeProvider name="light">{following('2:4')}</ThemeProvider>));
      await wait(100);
      expect(mockList.indexCalls).toHaveLength(0);
      expect(mockList.offsetCalls).toHaveLength(1);
    });

    it('a pause leaves the page where it is, and a hand scroll still reports the top ayah', async () => {
      const { view } = await enterPage13();
      mockList.indexCalls.length = 0;
      await act(async () => view.rerender(<ThemeProvider name="light">{following('2:3', null)}</ThemeProvider>));
      await wait(500);
      expect(mockList.indexCalls).toHaveLength(0);
      await act(async () => {
        mockList.props.onScrollEndDrag?.();
      });
      expect(onTopAyahMock).toHaveBeenCalled();
    });
  });

  it('a tap forwards the ayah it hit, and a long press opens its actions', async () => {
    const onSelectVerseKey = jest.fn();
    const onOpenAyahActions = jest.fn();
    await open(list({ anchorVerseKey: '2:1', onOpenAyahActions, onSelectVerseKey }));
    const width = pageWidthFor(390, 2 * 8 + 2 * MUSHAF_FRAME_SIDE);
    const target = screen.getByTestId('list-page-12-press');
    await act(async () => {
      fireEvent(target, 'press', { nativeEvent: { locationX: 40, locationY: 5 / scaleFor(width) } });
    });
    expect(onSelectVerseKey).toHaveBeenCalledWith('2:1');
    await act(async () => {
      fireEvent(target, 'longPress', { nativeEvent: { locationX: 40, locationY: 25 / scaleFor(width) } });
    });
    expect(onOpenAyahActions).toHaveBeenCalledWith('2:2');
  });

  it('the ayah the reader has open reaches its page as the wash', async () => {
    useReaderSelection.getState().setSheetVerseKey('2:1');
    try {
      await open(list({ anchorVerseKey: '2:1' }));
      const washes = skiaCalls.filter((call) => call.op === 'Path').map((call) => call.color);
      expect(washes).toContain(themes.light.colors.highlightActive);
    } finally {
      resetReaderSelection();
    }
  });

  it('a page that cannot be loaded shows its error row, and retry loads it again', async () => {
    pageState.corrupt.add(13);
    await open(list({ anchorVerseKey: '2:1' }));
    expect(screen.getByTestId('list-error-13')).toBeTruthy();
    pageState.corrupt.delete(13);
    await act(async () => {
      fireEvent.press(screen.getByRole('button', { name: 'إعادة المحاولة' }));
    });
    await waitFor(() => expect(screen.queryByTestId('list-error-13')).toBeNull());
    expect(screen.getByTestId('list-page-13')).toBeTruthy();
  });

  it('a non-Hafs mushaf draws no marks: the verse ids of another print never land on its ayahs', async () => {
    await open(
      list({ anchorVerseKey: '2:1', highlightsByVerseId: new Map([[1, 'rose']]), mushafKey: 'warsh', recitedVerseKey: '2:1', recitedWord: null }),
    );
    // Only the recited ayah's wash is drawn; the rose mark of verse id 1 is not.
    const colours = skiaCalls.filter((call) => call.op === 'Path').map((call) => call.color);
    expect(colours).not.toContain(themes.light.colors.highlightRose);
    expect(colours.every((colour) => colour === themes.light.colors.highlightActive)).toBe(true);
  });

  it('lays a page out in Arabic and English at the same size, centred in the window', async () => {
    mockWidth.value = 1024;
    resetSkiaCalls();
    await open(list({ anchorVerseKey: '2:1' }), { locale: 'en' });
    const english = skiaCalls.find((call) => call.op === 'Group' && call.transform !== undefined)?.transform;
    resetSkiaCalls();
    await open(list({ anchorVerseKey: '2:1' }), { locale: 'ar' });
    const arabic = skiaCalls.find((call) => call.op === 'Group' && call.transform !== undefined)?.transform;
    expect(arabic).toBe(english);
    // The page takes the full column now (no 600 cap): 1024 window − 2 × 8 gutters.
    expect(arabic).toBe(JSON.stringify([{ translateY: 0 }, { scale: (1024 - 2 * 8) / 345 }]));
  });

  it('re-anchors on the same ayah when the window size changes, without animating', async () => {
    const view = await open(list({ anchorVerseKey: '2:2' }));
    await waitFor(() => expect(mockList.indexCalls.length).toBeGreaterThan(0));
    // The column lays out again at the new size; the list keeps its state and only its width changes.
    await act(async () => {
      fireEvent(view.getByTestId('list'), 'layout', { nativeEvent: { layout: { height: 844, width: 1024, x: 0, y: 0 } } });
    });
    await waitFor(() => expect(mockList.indexCalls.length).toBeGreaterThan(1));
    expect(mockList.indexCalls[mockList.indexCalls.length - 1]!.animated).toBe(false);
  });

  it('mounts a page and a half ahead of the viewport', async () => {
    await open(list());
    expect(mockList.props.drawDistance).toBe(1.5 * pageHeightFor(pageWidthFor(390, 2 * 8 + 2 * MUSHAF_FRAME_SIDE)));
  });

  it('the page width is 374 on a 390 window (8 pt sides, no frame)', () => {
    expect(pageWidthFor(390, 2 * 8 + 2 * MUSHAF_FRAME_SIDE)).toBeCloseTo(374, 5);
  });

  it('the page width follows the list column, not the window, and is not capped at 600 (item 7)', async () => {
    mockWidth.value = 1024;
    const view = await open(list({ anchorVerseKey: '2:1' }));
    await waitFor(() => expect(mockList.indexCalls.length).toBeGreaterThan(0));
    fireEvent(view.getByTestId('list'), 'layout', { nativeEvent: { layout: { height: 800, width: 874, x: 0, y: 0 } } });
    // 874 column − 2 × 8 gutters = 858, not the 600 cap and not the 1024 window.
    await waitFor(() => expect(mockList.indexCalls.at(-1)!.viewOffset).toBeCloseTo(artworkTop(858), 6));
  });

  it('does not take the safe-area insets off a measured column twice (item 7)', async () => {
    mockInsets.value = { bottom: 0, left: 62, right: 62, top: 0 };
    const view = await open(list({ anchorVerseKey: '2:1' }));
    await waitFor(() => expect(mockList.indexCalls.length).toBeGreaterThan(0));
    // Measured on the iPhone 17 Pro simulator in landscape: the column is already inside the insets.
    fireEvent(view.getByTestId('list'), 'layout', { nativeEvent: { layout: { height: 402, width: 750, x: 62, y: 0 } } });
    // 750 − 2 × 8 = 734, not 610.
    await waitFor(() => expect(mockList.indexCalls.at(-1)!.viewOffset).toBeCloseTo(artworkTop(734), 6));
  });

  it('before the first layout, shows only the skeleton backdrop, the window wide less the insets (item 7)', async () => {
    mockWidth.value = 874;
    mockInsets.value = { bottom: 0, left: 62, right: 62, top: 0 };
    const tasks: (() => void)[] = [];
    globalThis.requestIdleCallback = ((task: () => void) => {
      tasks.push(task);
      return 0;
    }) as unknown as typeof requestIdleCallback;
    await renderUi(list({ anchorVerseKey: '2:2', spread: true }));
    // 874 − 62 − 62 − 2 × 8 = 734.
    expect(screen.getByTestId('list-backdrop-skeleton', { includeHiddenElements: true }).parent!.props.style).toMatchObject({ width: 734 });
    // No page list, no geometry for the loader, no idle load and no anchor scroll from a guessed size.
    expect(screen.queryByTestId('list-row-12')).toBeNull();
    expect(Object.keys(mockList.props)).toHaveLength(0);
    expect(mockConfigure).not.toHaveBeenCalled();
    expect(tasks).toHaveLength(0);
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 50));
    });
    expect(mockList.indexCalls).toHaveLength(0);
  });

  describe('fast flings: no blank page area, and a load repaints only its row', () => {
    const hidden = { includeHiddenElements: true } as const;

    it('puts a decorative skeleton the page wide behind the list, and gives every row an opaque page surface', async () => {
      await open(list({ anchorVerseKey: '2:1' }));
      const backdrop = screen.getByTestId('list-backdrop', hidden);
      expect(backdrop.props.pointerEvents).toBe('none');
      expect(backdrop.props.accessibilityElementsHidden).toBe(true);
      expect(screen.getByTestId('list-backdrop-skeleton', hidden)).toBeTruthy();
      expect(screen.getByTestId('list-backdrop-skeleton', hidden).parent!.props.style).toMatchObject({
        width: pageWidthFor(390, 2 * 8 + 2 * MUSHAF_FRAME_SIDE),
      });
      expect(screen.getByTestId('list-row-12')).toHaveStyle({ backgroundColor: themes.light.colors.surfacePage });
      expect(screen.getByTestId('list-row-13')).toHaveStyle({ backgroundColor: themes.light.colors.surfacePage });
    });

    it('records every page picture in an idle task, never while a row renders', async () => {
      const recordings = () => skiaCalls.filter((call) => call.op === 'beginRecording').length;
      let idle = 0;
      let depth = 0;
      // The next idle task is asked for from inside the last one: only the outermost task counts its recordings.
      globalThis.requestIdleCallback = ((task: () => void) => {
        const before = recordings();
        depth += 1;
        task();
        depth -= 1;
        if (depth === 0) {
          idle += recordings() - before;
        }
        return 0;
      }) as unknown as typeof requestIdleCallback;
      await open(list({ anchorVerseKey: '2:1', recitedVerseKey: '2:1', recitedWord: 1 }));
      await waitFor(() => expect(screen.getByTestId('list-page-12-press')).toBeTruthy());
      expect(idle).toBeGreaterThan(0);
      expect(recordings() - idle).toBe(0);
    });

    it('draws a mounted page that no prefetch asked for (the rows queue themselves)', async () => {
      // The window holds pages 12 to 18; the prefetch around page 12 reaches 16. No viewability report comes.
      await open(list({ anchorVerseKey: '2:1' }));
      await waitFor(() => expect(screen.getByTestId('list-page-18-press')).toBeTruthy());
      expect(screen.queryByTestId('list-page-18-skeleton')).toBeNull();
    });

    it('records the recited word\'s light picture in idle, so the pill shows the word in the light colour', async () => {
      pageState.boxes = [{ ayah: 1, line: 1, position: 1, surah: 2, x0: 0, x1: 10, y0: 0, y1: 10 }];
      await open(list({ anchorVerseKey: '2:1', recitedVerseKey: '2:1', recitedWord: 1 }));
      await waitFor(() =>
        expect(
          skiaCalls.some((call) => call.op === 'Picture' && call.pictureColor === themes.light.colors.onBrandSurface),
        ).toBe(true),
      );
    });

    it('repaints only the row whose page loaded', async () => {
      const tasks: (() => void)[] = [];
      globalThis.requestIdleCallback = ((task: () => void) => {
        tasks.push(task);
        return 0;
      }) as unknown as typeof requestIdleCallback;
      await open(list({ anchorVerseKey: '2:1' }));
      // Page 12 first: the anchor page, mounted.
      await act(async () => {
        tasks.shift()!();
      });
      expect(screen.getByTestId('list-page-12-press')).toBeTruthy();
      expect(screen.getByTestId('list-page-13-skeleton')).toBeTruthy();
      jest.useFakeTimers();
      try {
        // Page 12's own two re-send passes (useCanvasRedraw) finish first: they belong to its load, not to page 13's.
        await act(async () => {
          jest.advanceTimersByTime(1000);
        });
        resetSkiaCalls();
        await act(async () => {
          tasks.shift()!();
        });
        expect(screen.getByTestId('list-page-13-press')).toBeTruthy();
        // Page 13's picture is drawn; page 12's row did not paint again.
        const drawn = skiaCalls.filter((call) => call.op === 'Picture');
        expect(drawn).toHaveLength(1);
        const page13 = drawn[0]!.picture;
        // Then page 13 alone sends its picture twice more (next frame, then once settled).
        resetSkiaCalls();
        await act(async () => {
          jest.advanceTimersByTime(1000);
        });
        const later = skiaCalls.filter((call) => call.op === 'Picture');
        expect(later.length).toBeGreaterThan(0);
        expect(later.every((call) => call.picture === page13)).toBe(true);
      } finally {
        jest.useRealTimers();
      }
    });
  });

  describe('full-height pages (ADR 0104 item 4)', () => {
    const PHONE = { height: 844, width: 390, x: 0, y: 0 };
    const width = pageWidthFor(390, 2 * 8 + 2 * MUSHAF_FRAME_SIDE);
    /** Two lines of page 12 with word data: ayah 1 on the first, ayah 2 on the second. */
    const TWO_LINES = [
      { ayah: 1, line: 1, position: 1, surah: 2, x0: 0, x1: 40, y0: 20, y1: 56.3 },
      { ayah: 2, line: 2, position: 1, surah: 2, x0: 0, x1: 40, y0: 60, y1: 96.3 },
    ];

    async function measured(layout: typeof PHONE, overrides: Partial<MushafSvgListProps> = {}) {
      return open(list({ anchorVerseKey: '2:2', spread: true, ...overrides }), undefined, layout);
    }

    it('draws each spread page the viewport tall, keeps the dividers and scrolls freely', async () => {
      pageState.contours = true;
      pageState.boxes = TWO_LINES;
      await measured(PHONE, { contentBottomInset: 34 });
      const viewport = 844 - 34;
      expect(screen.getByTestId('list-break-12')).toBeTruthy();
      expect(screen.getByTestId('list-break-13')).toBeTruthy();
      expect(mockList.props.pagingEnabled).toBeUndefined();
      expect(mockList.props.decelerationRate).toBeUndefined();
      // unitsHeight = 345 × viewport / pageWidth, so the page is drawn exactly the viewport tall.
      expect(screen.getByTestId('list-page-12')).toHaveStyle({ height: viewport, width });
    });

    it.each([
      ['spread is off', PHONE, { spread: false }, pageHeightFor(width)],
      ['the page is zoomed', PHONE, { zoom: 2 }, null],
      ['the viewport is shorter than the page in a tall window (a landscape iPad)', { height: 744, width: 1133, x: 0, y: 0 }, {}, pageHeightFor(1133 - 16)],
    ])('keeps the page as before when %s', async (_name, layout, overrides, printedHeight) => {
      pageState.contours = true;
      pageState.boxes = TWO_LINES;
      await measured(layout, overrides);
      expect(screen.getByTestId('list-break-13')).toBeTruthy();
      expect(screen.getByTestId('list-frame-12').props.style).toBeUndefined();
      if (printedHeight !== null) {
        expect(screen.getByTestId('list-page-12')).toHaveStyle({ height: printedHeight });
      }
    });

    describe('on a landscape phone (ADR 0143)', () => {
      const LANDSCAPE = { height: 402, width: 874, x: 0, y: 0 };
      const printed = pageHeightFor(874 - 16);

      beforeEach(() => {
        mockWidth.value = LANDSCAPE.width;
        mockWidth.height = LANDSCAPE.height;
        pageState.contours = true;
        pageState.boxes = TWO_LINES;
      });

      it.each(['vertical', 'horizontal'] as const)('opens the lines a little and keeps the page width (%s paging)', async (turn) => {
        useReaderSettings.getState().setMushafPageTurn(turn);
        await measured(LANDSCAPE);
        const page = flatStyle(screen.getByTestId('list-page-12').props.style);
        expect(page.width).toBe(874 - 16);
        expect(page.height).toBeCloseTo(printed * SHORT_WINDOW_PAGE_STRETCH, 4);
      });

      it.each([
        ['zoomed', { zoom: 2 }],
        ['a pack without word data', { spread: false }],
      ])('leaves the page alone when %s', async (_name, overrides) => {
        await measured(LANDSCAPE, overrides);
        expect(screen.getByTestId('list-frame-12').props.style).toBeUndefined();
      });

      it('scrolls to the ayah on its moved line', async () => {
        const box = printed * SHORT_WINDOW_PAGE_STRETCH;
        mockList.itemHeight = box + 48;
        await measured(LANDSCAPE);
        await waitFor(() => expect(mockList.indexCalls.length).toBeGreaterThan(0));
        const extra = 550 * (SHORT_WINDOW_PAGE_STRETCH - 1);
        expect(mockList.indexCalls.at(-1)!.viewOffset).toBeCloseTo(48 + (60 + extra) * scaleFor(874 - 16), 3);
      });
    });

    it.each([
      ['taller than the viewport', 0.75, undefined],
      ['shorter than the viewport', 0.5, 1000],
    ])('zooms out to a narrower printed page, centred, when it is %s (ADR 0145)', async (_name, zoom, height) => {
      pageState.contours = true;
      pageState.boxes = TWO_LINES;
      await measured({ height: 1000, width: 1133, x: 0, y: 0 }, { zoom });
      const narrow = (1133 - 16) * zoom;
      expect(screen.getByTestId('list-page-12')).toHaveStyle({ height: pageHeightFor(narrow), width: narrow });
      const frame = flatStyle(screen.getByTestId('list-frame-12').props.style);
      expect(frame).toMatchObject({ alignItems: 'center' });
      expect(frame.height).toBe(height);
    });

    it('centres the printed page in a viewport-tall box where the pack has no word data', async () => {
      await measured(PHONE);
      expect(screen.getByTestId('list-page-12')).toHaveStyle({ height: pageHeightFor(width), width });
      expect(screen.getByTestId('list-frame-12')).toHaveStyle({ height: 844, justifyContent: 'center' });
    });

    it.each([
      ['with word data (spread)', true],
      ['without word data (printed, centred)', false],
    ])('shows a page not loaded yet as the skeleton, the viewport tall, %s', async (_name, contours) => {
      pageState.contours = contours;
      pageState.boxes = contours ? TWO_LINES : [];
      // The idle loads never run: every page is still waiting for its inflate.
      globalThis.requestIdleCallback = (() => 0) as unknown as typeof requestIdleCallback;
      await measured(PHONE);
      expect(screen.getByTestId('list-page-12-skeleton')).toBeTruthy();
      expect(screen.getByTestId('list-page-12')).toHaveStyle({ height: 844, width });
    });

    it('mounts a page and a half of tall pages ahead of the viewport', async () => {
      pageState.contours = true;
      pageState.boxes = TWO_LINES;
      await measured(PHONE);
      expect(mockList.props.drawDistance).toBe(1.5 * 844);
    });

    it('anchors on the spread line of the ayah: the divider plus its moved line', async () => {
      pageState.contours = true;
      pageState.boxes = TWO_LINES;
      mockList.itemHeight = 844 + 48;
      await measured(PHONE);
      await waitFor(() => expect(mockList.indexCalls.length).toBeGreaterThan(0));
      // The last line (ayah 2) moves down by all the extra height: 345 × 844 / pageWidth − 550.
      const extra = (345 * 844) / width - 550;
      expect(mockList.indexCalls.at(-1)!.viewOffset).toBeCloseTo(48 + (60 + extra) * scaleFor(width), 4);
    });

    describe('opening at a place draws once, with the final geometry', () => {
      const units = (345 * 844) / width;

      it.each([
        ['mid-page', '2:2', 48 + (60 + (units - 550)) * scaleFor(width)],
        ["at a surah's first ayah", '2:1', 48],
      ])('%s: one anchor scroll, on the spread page', async (_name, anchorVerseKey, viewOffset) => {
        pageState.contours = true;
        pageState.boxes = TWO_LINES;
        mockList.itemHeight = 844 + 48;
        const view = await renderUi(list({ anchorVerseKey, spread: true }));
        await act(async () => {
          await new Promise((resolve) => setTimeout(resolve, 50));
        });
        expect(mockList.indexCalls).toHaveLength(0);
        await act(async () => {
          fireEvent(view.getByTestId('list'), 'layout', { nativeEvent: { layout: PHONE } });
        });
        await act(async () => {
          await new Promise((resolve) => setTimeout(resolve, 500));
        });
        expect(mockList.indexCalls).toHaveLength(1);
        expect(mockList.indexCalls[0]).toMatchObject({ animated: false, index: 0 });
        expect(mockList.indexCalls[0]!.viewOffset).toBeCloseTo(viewOffset, 4);
      });

      it('gives the loader only the spread geometry, and records only spread pictures', async () => {
        pageState.contours = true;
        pageState.boxes = TWO_LINES;
        await measured(PHONE);
        await waitFor(() => expect(screen.getByTestId('list-page-12-press')).toBeTruthy());
        expect(mockConfigure).toHaveBeenCalled();
        for (const [view] of mockConfigure.mock.calls as [{ spreadHeight: number }][]) {
          expect(view.spreadHeight).toBeCloseTo(units, 6);
        }
        const recorded = skiaCalls.filter((call) => call.op === 'beginRecording');
        expect(recorded.length).toBeGreaterThan(0);
        // No printed picture (550 units tall) recorded first and thrown away.
        for (const call of recorded) {
          expect((call as unknown as { rect: { height: number } }).rect.height).toBeCloseTo(units, 6);
        }
      });

      it('a row still showing its skeleton reads no word data from the pack while it renders', async () => {
        pageState.contours = true;
        pageState.boxes = TWO_LINES;
        globalThis.requestIdleCallback = (() => 0) as unknown as typeof requestIdleCallback;
        const base = fakeReader();
        const contourBlocksForPage = jest.fn(base.contourBlocksForPage);
        const reader = { ...base, contourBlocksForPage, hasWordContours: true } as unknown as SvgMushafPackReader;
        await measured(PHONE, { reader });
        expect(screen.getByTestId('list-page-13-skeleton')).toBeTruthy();
        // Page 12 is read once, by the anchor scroll; the other rows wait for their idle loads.
        expect(contourBlocksForPage.mock.calls.map(([page]) => page).filter((page) => page !== 12)).toEqual([]);
      });

      it('loads the anchor page first: its model and its spread picture in the first idle task', async () => {
        pageState.contours = true;
        pageState.boxes = TWO_LINES;
        const tasks: (() => void)[] = [];
        globalThis.requestIdleCallback = ((task: () => void) => {
          tasks.push(task);
          return 0;
        }) as unknown as typeof requestIdleCallback;
        await measured(PHONE);
        expect(screen.getByTestId('list-page-12-skeleton')).toBeTruthy();
        await act(async () => {
          tasks.shift()!();
        });
        expect(screen.getByTestId('list-page-12-press')).toBeTruthy();
        expect(screen.getByTestId('list-page-12')).toHaveStyle({ height: 844, width });
        expect(screen.getByTestId('list-page-13-skeleton')).toBeTruthy();
      });
    });
  });
});

describe('the tajweed colours in the list (ADR 0121 Part B)', () => {
  const PHONE = { height: 844, width: 390, x: 0, y: 0 };

  beforeEach(() => {
    mockTajweed.reader = {};
  });

  afterEach(() => {
    mockTajweed.reader = null;
  });

  it('hands the loader the theme colours in the pack order when the colours are on for Hafs', async () => {
    useReaderSettings.getState().setTajweed(true);
    await open(list({ anchorVerseKey: '2:1' }), undefined, PHONE);

    const last = mockConfigure.mock.calls.at(-1)![0] as { tajweed: readonly string[] | null };
    expect(last.tajweed).toEqual(tajweedColorNames.map((name) => themes.light.tajweed[name]));
  });

  it('gives no palette when the colours are off', async () => {
    useReaderSettings.getState().setTajweed(false);
    await open(list({ anchorVerseKey: '2:1' }), undefined, PHONE);

    const last = mockConfigure.mock.calls.at(-1)![0] as { tajweed: readonly string[] | null };
    expect(last.tajweed).toBeNull();
  });

  it('gives null for a colour switched off, and the theme colour for the others', async () => {
    useReaderSettings.getState().setTajweed(true);
    useReaderSettings.getState().setTajweedColourShown('red', false);
    await open(list({ anchorVerseKey: '2:1' }), undefined, PHONE);

    const last = mockConfigure.mock.calls.at(-1)![0] as { tajweed: readonly (string | null)[] | null };
    expect(last.tajweed).toEqual(
      tajweedColorNames.map((name) => (name === 'red' ? null : themes.light.tajweed[name])),
    );
    useReaderSettings.getState().setTajweedColourShown('red', true);
  });

  it('gives no palette when every colour is switched off, the same as the colours being off', async () => {
    useReaderSettings.getState().setTajweed(true);
    for (const name of tajweedColorNames) {
      useReaderSettings.getState().setTajweedColourShown(name, false);
    }
    await open(list({ anchorVerseKey: '2:1' }), undefined, PHONE);

    const last = mockConfigure.mock.calls.at(-1)![0] as { tajweed: readonly (string | null)[] | null };
    expect(last.tajweed).toBeNull();
    for (const name of tajweedColorNames) {
      useReaderSettings.getState().setTajweedColourShown(name, true);
    }
  });

  it('gives no palette for a riwayah other than Hafs, even when the colours are on', async () => {
    useReaderSettings.getState().setTajweed(true);
    await open(list({ anchorVerseKey: '2:1', mushafKey: 'warsh' }), undefined, PHONE);

    const last = mockConfigure.mock.calls.at(-1)![0] as { tajweed: readonly string[] | null };
    expect(last.tajweed).toBeNull();
  });

  it('gives no palette while the Hafs pack has no tajweed pack installed', async () => {
    mockTajweed.reader = null;
    useReaderSettings.getState().setTajweed(true);
    await open(list({ anchorVerseKey: '2:1' }), undefined, PHONE);

    const last = mockConfigure.mock.calls.at(-1)![0] as { tajweed: readonly string[] | null };
    expect(last.tajweed).toBeNull();
  });
});

