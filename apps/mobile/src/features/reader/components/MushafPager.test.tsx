import { createRef } from 'react';
import { I18nManager, Text } from 'react-native';

import { locales, renderUi } from '../../../../jest/render-ui';
import { MushafPager, type MushafPagerRef } from './MushafPager';

type FlatProps = Record<string, any>;
// A recording FlatList: the test renderer shows host views only, and the pager's contract is the props it passes.
const mockFlat: { props: FlatProps; scrollToIndex: jest.Mock } = { props: {}, scrollToIndex: jest.fn() };
jest.mock('react-native/Libraries/Lists/FlatList', () => {
  const React = jest.requireActual<typeof import('react')>('react');
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  const FlatList = React.forwardRef((props: FlatProps, ref: React.Ref<unknown>) => {
    mockFlat.props = props;
    React.useImperativeHandle(ref, () => ({ scrollToIndex: mockFlat.scrollToIndex }));
    const index = (props.initialScrollIndex as number | undefined) ?? 0;
    return <View testID={props.testID as string}>{props.renderItem({ index, item: props.data[index] })}</View>;
  });
  FlatList.displayName = 'FlatList';
  return { __esModule: true, default: FlatList };
});

const PAGES = Array.from({ length: 604 }, (_, index) => index + 1);
const WIDTH = 390;

function pager(ref = createRef<MushafPagerRef>(), props: Partial<Parameters<typeof MushafPager>[0]> = {}) {
  return (
    <MushafPager
      data={PAGES}
      initialScrollIndex={9}
      itemWidth={WIDTH}
      keyExtractor={(page) => String(page)}
      ref={ref}
      renderItem={({ item }) => <Text testID={`page-${item}`}>{item}</Text>}
      testID="pager"
      {...props}
    />
  );
}

function scrollEvent(x: number) {
  return { nativeEvent: { contentOffset: { x, y: 0 }, contentSize: { height: 800, width: PAGES.length * WIDTH }, layoutMeasurement: { height: 800, width: WIDTH } } };
}

describe('MushafPager', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it.each(locales)('opens on its initial page with exact page offsets in %s', async (locale) => {
    const view = await renderUi(pager(), { locale });
    const list = mockFlat;
    expect(list.props.horizontal).toBe(true);
    expect(list.props.pagingEnabled).toBe(true);
    expect(list.props.initialScrollIndex).toBe(9);
    expect(list.props.getItemLayout(undefined, 9)).toEqual({ index: 9, length: WIDTH, offset: 9 * WIDTH });
    expect(view.getByTestId('page-10')).toBeOnTheScreen();
  });

  it('answers the FlashList calls the Mushaf lists make', async () => {
    const ref = createRef<MushafPagerRef>();
    const view = await renderUi(pager(ref));
    expect(view.getByTestId('pager')).toBeOnTheScreen();
    const { scrollToIndex } = mockFlat;
    expect(ref.current!.getLayout(3)).toEqual({ height: 0, width: WIDTH, x: 3 * WIDTH, y: 0 });
    expect(ref.current!.getLayout(604)).toBeUndefined();
    expect(ref.current!.getFirstItemOffset()).toBe(0);
    expect(ref.current!.getAbsoluteLastScrollOffset()).toBe(9 * WIDTH);
    ref.current!.scrollToOffset({ animated: true, offset: 12 * WIDTH });
    expect(scrollToIndex).toHaveBeenLastCalledWith({ animated: true, index: 12 });
    ref.current!.scrollToOffset({ offset: 99999 * WIDTH });
    expect(scrollToIndex).toHaveBeenLastCalledWith({ animated: false, index: 603 });
  });

  it('reports the offset from the start edge, in LTR and RTL', async () => {
    const ref = createRef<MushafPagerRef>();
    const onScrollEndDrag = jest.fn();
    await renderUi(pager(ref, { onScrollEndDrag }));
    const list = mockFlat;
    jest.replaceProperty(I18nManager, 'isRTL', false);
    list.props.onScrollEndDrag(scrollEvent(5 * WIDTH));
    expect(ref.current!.getAbsoluteLastScrollOffset()).toBe(5 * WIDTH);
    expect(onScrollEndDrag).toHaveBeenCalledTimes(1);
    jest.replaceProperty(I18nManager, 'isRTL', true);
    // Cartesian x counts from the left; in RTL the first page is on the right.
    list.props.onScroll(scrollEvent((PAGES.length - 1 - 5) * WIDTH));
    expect(ref.current!.getAbsoluteLastScrollOffset()).toBe(5 * WIDTH);
  });

  it('reopens on its current page when the page width changes (rotation)', async () => {
    const ref = createRef<MushafPagerRef>();
    const view = await renderUi(pager(ref));
    mockFlat.props.onScroll(scrollEvent(20 * WIDTH));
    await view.rerender(pager(ref, { initialScrollIndex: 43, itemWidth: 800 }));
    expect(mockFlat.props.initialScrollIndex).toBe(43);
    expect(ref.current!.getAbsoluteLastScrollOffset()).toBe(43 * 800);
    expect(view.getByTestId('page-44')).toBeOnTheScreen();
  });

  it('passes viewable pages on through one stable handler', async () => {
    const onViewableItemsChanged = jest.fn();
    await renderUi(pager(undefined, { onViewableItemsChanged }));
    const list = mockFlat;
    list.props.onViewableItemsChanged({ changed: [], viewableItems: [{ index: 4, isViewable: true, item: 5, key: '5' }] });
    expect(onViewableItemsChanged).toHaveBeenCalledWith({ viewableItems: [{ index: 4, isViewable: true, item: 5 }] });
  });

  it('turns the paging off when scrollEnabled is false, and on by default', async () => {
    await renderUi(pager(undefined, { scrollEnabled: false }));
    expect(mockFlat.props.scrollEnabled).toBe(false);

    await renderUi(pager());
    expect(mockFlat.props.scrollEnabled).toBe(true);
  });
});
