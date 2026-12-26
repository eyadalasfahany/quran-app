import { act, screen } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';
import { resetWindowSize, setWindowSize } from '../../../../jest/window-size';
import { WORSHIP_BOOKS } from '../data/books';

import { pagesInOrder, WorshipBookPagesScreen } from './WorshipBookPagesScreen';

type Props = Record<string, any>;
const pager: { props: Props } = { props: {} };
const pageProps: Record<number, Props> = {};

jest.mock('@/features/reader/components/MushafPager', () => {
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  return {
    MushafPager: (props: Props) => {
      pager.props = props;
      const index = props.initialScrollIndex as number;
      return <View testID="fixture-pager">{props.renderItem({ index, item: props.data[index] })}</View>;
    },
  };
});

jest.mock('../components/WorshipBookPage', () => {
  const { Text } = jest.requireActual<typeof import('react-native')>('react-native');
  return {
    WorshipBookPage: (props: Props) => {
      pageProps[props.page as number] = props;
      return <Text testID={`fixture-page-${props.page}`}>{`page ${props.page} ${props.active ? 'active' : 'idle'}`}</Text>;
    },
  };
});

const mockEnsure = jest.fn<Promise<string>, [string, number]>(() => Promise.resolve('file:///fixture.webp'));
jest.mock('../data/bookPages', () => ({ ensureBookPage: (bookId: string, page: number) => mockEnsure(bookId, page) }));

jest.mock('react-native-safe-area-context', () => {
  const actual = jest.requireActual<typeof import('react-native-safe-area-context')>('react-native-safe-area-context');
  return { ...actual, useSafeAreaInsets: () => ({ bottom: 0, left: 0, right: 0, top: 0 }) };
});

jest.mock('expo-router', () => ({
  router: { back: jest.fn(), canGoBack: jest.fn(() => true), push: jest.fn(), replace: jest.fn() },
}));

const khatwa = WORSHIP_BOOKS.find((book) => book.id === 'khatwa')!; // 35 pages
const TOTAL = 35;

const visible = (page: number) => ({ viewableItems: [{ isViewable: true, item: page, index: 0 }] });

beforeEach(() => {
  mockEnsure.mockClear();
  pager.props = {};
});

afterEach(() => {
  resetWindowSize();
});

describe('pagesInOrder', () => {
  it('lists page 1 first under RTL', () => {
    expect(pagesInOrder(3, true)).toEqual([1, 2, 3]);
  });

  it('reverses the list under LTR, so page 1 is still on the right', () => {
    expect(pagesInOrder(3, false)).toEqual([3, 2, 1]);
  });
});

describe('WorshipBookPagesScreen', () => {
  it('starts on page 1, which is first in the list under Arabic', async () => {
    await renderUi(<WorshipBookPagesScreen book={khatwa} />);

    expect(pager.props.data[0]).toBe(1);
    expect(pager.props.initialScrollIndex).toBe(0);
    expect(screen.getByTestId('fixture-page-1')).toHaveTextContent('page 1 active');
  });

  it('keeps page 1 on the right under English: the list is reversed and starts on the last index', async () => {
    await renderUi(<WorshipBookPagesScreen book={khatwa} />, { locale: 'en' });

    expect(pager.props.data[0]).toBe(TOTAL);
    expect(pager.props.data[TOTAL - 1]).toBe(1);
    expect(pager.props.initialScrollIndex).toBe(TOTAL - 1);
  });

  it('tracks the page from what is visible, and moves the start index to it', async () => {
    await renderUi(<WorshipBookPagesScreen book={khatwa} />);

    await act(async () => {
      pager.props.onViewableItemsChanged(visible(5));
    });
    expect(pager.props.initialScrollIndex).toBe(4);
    expect(screen.getByTestId('fixture-page-5')).toHaveTextContent('page 5 active');
  });

  it('keeps the current page when two pages share the frame', async () => {
    await renderUi(<WorshipBookPagesScreen book={khatwa} />);

    await act(async () => {
      pager.props.onViewableItemsChanged({ viewableItems: [visible(4).viewableItems[0], { isViewable: true, item: 5, index: 1 }] });
    });
    expect(pager.props.initialScrollIndex).toBe(0);
  });

  it('keeps the page when the window is resized', async () => {
    await renderUi(<WorshipBookPagesScreen book={khatwa} />);
    await act(async () => {
      pager.props.onViewableItemsChanged(visible(7));
    });

    await act(async () => {
      setWindowSize(600, 390);
    });
    expect(pager.props.itemWidth).toBe(600);
    expect(pager.props.initialScrollIndex).toBe(6);
  });

  it('stops the pager from scrolling while a page is zoomed, and allows it again when fitted', async () => {
    await renderUi(<WorshipBookPagesScreen book={khatwa} />);
    expect(pager.props.scrollEnabled).toBe(true);

    await act(async () => {
      pageProps[1]?.onZoomChange(true);
    });
    expect(pager.props.scrollEnabled).toBe(false);

    await act(async () => {
      pageProps[1]?.onZoomChange(false);
    });
    expect(pager.props.scrollEnabled).toBe(true);
  });

  it('puts the pager back on its page when a pinch starts a zoom, since two fingers can drag it between two pages', async () => {
    await renderUi(<WorshipBookPagesScreen book={khatwa} />);
    await act(async () => {
      pager.props.onViewableItemsChanged(visible(1));
    });
    const scrollToIndex = jest.fn();
    pager.props.ref.current = { scrollToIndex };

    await act(async () => {
      pageProps[1]?.onZoomChange(true);
    });
    expect(scrollToIndex).toHaveBeenCalledWith({ animated: false, index: pager.props.initialScrollIndex });

    await act(async () => {
      pageProps[1]?.onZoomChange(false);
    });
    expect(scrollToIndex).toHaveBeenCalledTimes(1);
  });

  it('fetches the next two pages ahead of the one on screen', async () => {
    await renderUi(<WorshipBookPagesScreen book={khatwa} />);

    expect(mockEnsure).toHaveBeenCalledWith('khatwa', 2);
    expect(mockEnsure).toHaveBeenCalledWith('khatwa', 3);
    expect(mockEnsure).not.toHaveBeenCalledWith('khatwa', 4);
  });

  it('draws the zoom hint and the note under the picture, and no footer in a short window', async () => {
    await renderUi(<WorshipBookPagesScreen book={khatwa} />);
    expect(screen.getByTestId('worship-book-pages-hint')).toBeOnTheScreen();
    expect(screen.getByRole('link', { name: 'الكتاب الأصلي PDF' })).toBeOnTheScreen();

    await act(async () => {
      setWindowSize(844, 390);
    });
    expect(screen.queryByTestId('worship-book-pages-hint')).toBeNull();
    expect(screen.queryByTestId('worship-book-pages-note')).toBeNull();
    expect(screen.queryByRole('link', { name: 'الكتاب الأصلي PDF' })).toBeNull();
  });

  it('does not make the picture area one accessible control, so its buttons stay reachable', async () => {
    await renderUi(<WorshipBookPagesScreen book={khatwa} />);

    expect(screen.getByTestId('worship-book-pages')).not.toHaveProp('accessibilityRole', 'adjustable');
    expect(screen.getByTestId('worship-book-pages')).not.toHaveProp('accessible', true);
  });
});
