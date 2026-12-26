import { forwardRef, useCallback, useImperativeHandle, useLayoutEffect, useRef, type ComponentType, type ReactElement } from 'react';
import {
  FlatList,
  I18nManager,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollViewProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { useTheme } from '@/core/theme';

/** The part of FlashList's ref the Mushaf lists call, so one code path drives either list. */
export type MushafPagerRef = {
  getLayout: (index: number) => { height: number; width: number; x: number; y: number } | undefined;
  getFirstItemOffset: () => number;
  /** The flow-relative offset (from the start edge, also in RTL), as FlashList reports it. */
  getAbsoluteLastScrollOffset: () => number;
  scrollToOffset: (options: { offset: number; animated?: boolean | null }) => void;
  scrollToIndex: (options: { index: number; animated?: boolean | null }) => Promise<void>;
};

export type MushafPagerProps = {
  data: readonly number[];
  /** Every page is exactly this wide (the list's own width): `pagingEnabled` snaps by it. */
  itemWidth: number;
  renderItem: (info: { item: number; index: number }) => ReactElement | null;
  keyExtractor: (item: number) => string;
  extraData?: unknown;
  initialScrollIndex?: number;
  contentContainerStyle?: StyleProp<ViewStyle>;
  onViewableItemsChanged?: (info: { viewableItems: { isViewable: boolean; item: number; index: number | null }[] }) => void;
  viewabilityConfig?: { itemVisiblePercentThreshold?: number };
  onScrollBeginDrag?: () => void;
  onScrollEndDrag?: () => void;
  onMomentumScrollEnd?: () => void;
  renderScrollComponent?: ComponentType<ScrollViewProps>;
  /** Default true. A caller that zooms a page turns the paging off while it is zoomed. */
  scrollEnabled?: boolean;
  testID?: string;
};

// Two pages each side stay mounted: a swipe never reaches a page that is not drawn (ADR 0115).
const WINDOW_SIZE = 5;

/**
 * Horizontal book paging for the Mushaf (ADR 0115). React Native's FlatList with `getItemLayout`: every page's offset is
 * known before anything is measured, so it opens straight on its page and keeps its place in RTL. FlashList v2 guesses
 * unmeasured items at 200 px (it ignores a size from `overrideItemLayout`), and in a horizontal RTL list it scrolled to
 * the guess and drew blank pages until its measurements caught up (device, Dec 2026). Opaque, so the list's skeleton
 * backdrop never shows between or under the pages.
 */
export const MushafPager = forwardRef<MushafPagerRef, MushafPagerProps>(function MushafPager(
  { data, itemWidth, onScrollEndDrag, onMomentumScrollEnd, onViewableItemsChanged, renderScrollComponent, scrollEnabled = true, ...rest },
  ref,
): ReactElement {
  const theme = useTheme();
  const listRef = useRef<FlatList<number>>(null);
  const offset = useRef((rest.initialScrollIndex ?? 0) * itemWidth);
  // A new page width (rotation) remounts the list on its current page: kept, the old pixel offset showed another page.
  const width = useRef(itemWidth);
  if (width.current !== itemWidth) {
    width.current = itemWidth;
    offset.current = (rest.initialScrollIndex ?? 0) * itemWidth;
  }

  // FlatList refuses a new onViewableItemsChanged after mount: one stable handler calls the latest prop.
  const viewable = useRef(onViewableItemsChanged);
  useLayoutEffect(() => {
    viewable.current = onViewableItemsChanged;
  });
  const onViewable = useCallback(
    ({ viewableItems }: { viewableItems: { isViewable: boolean; item: unknown; index?: number | null }[] }) =>
      viewable.current?.({
        viewableItems: viewableItems.map((token) => ({
          index: token.index ?? null,
          isViewable: token.isViewable,
          item: token.item as number,
        })),
      }),
    [],
  );

  const clampIndex = useCallback((index: number) => Math.min(Math.max(0, index), Math.max(0, data.length - 1)), [data.length]);

  useImperativeHandle(
    ref,
    () => ({
      getAbsoluteLastScrollOffset: () => offset.current,
      getFirstItemOffset: () => 0,
      getLayout: (index) =>
        index < 0 || index >= data.length ? undefined : { height: 0, width: itemWidth, x: index * itemWidth, y: 0 },
      // An offset is always a page's start here: scrolling by index keeps the list's own RTL handling.
      scrollToIndex: ({ index, animated }) => {
        listRef.current?.scrollToIndex({ animated: animated ?? false, index: clampIndex(index) });
        return Promise.resolve();
      },
      scrollToOffset: ({ offset: target, animated }) => {
        listRef.current?.scrollToIndex({ animated: animated ?? false, index: clampIndex(Math.round(target / Math.max(itemWidth, 1))) });
      },
    }),
    [clampIndex, data.length, itemWidth],
  );

  // The scroll event's offset is cartesian; the lists read it from the start edge, as FlashList gives it.
  const track = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      const { contentOffset, contentSize, layoutMeasurement } = event.nativeEvent;
      offset.current = I18nManager.isRTL ? contentSize.width - contentOffset.x - layoutMeasurement.width : contentOffset.x;
    },
    [],
  );

  return (
    <FlatList
      {...rest}
      data={data}
      getItemLayout={(_, index) => ({ index, length: itemWidth, offset: index * itemWidth })}
      horizontal
      initialNumToRender={1}
      key={itemWidth}
      maxToRenderPerBatch={2}
      onMomentumScrollEnd={(event) => {
        track(event);
        onMomentumScrollEnd?.();
      }}
      onScroll={track}
      onViewableItemsChanged={onViewable}
      onScrollEndDrag={(event) => {
        track(event);
        onScrollEndDrag?.();
      }}
      pagingEnabled
      ref={listRef}
      scrollEnabled={scrollEnabled}
      renderScrollComponent={renderScrollComponent === undefined ? undefined : (props) => {
        const Scroll = renderScrollComponent;
        return <Scroll {...props} />;
      }}
      scrollEventThrottle={16}
      scrollsToTop={false}
      showsHorizontalScrollIndicator={false}
      style={{ backgroundColor: theme.colors.surfacePage }}
      windowSize={WINDOW_SIZE}
    />
  );
});
