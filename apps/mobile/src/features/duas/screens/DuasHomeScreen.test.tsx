import { fireEvent, screen } from '@testing-library/react-native';
import { router } from 'expo-router';

import { renderUi } from '../../../../jest/render-ui';
import * as duasHooks from '../data/hooks';
import type { DuaCategory } from '../data/model';
import type { DuaTopic } from '../data/topics';
import { WIDE_COLUMN_MAX_WIDTH } from '@/core/layout';
import { DuasHomeScreen } from './DuasHomeScreen';

const mockedDuasHooks = duasHooks as jest.Mocked<typeof duasHooks>;
const mockReady = { value: true };
const mockWindowClass = { value: 'compact' as 'compact' | 'medium' | 'expanded' };

jest.mock('expo-router', () => ({
  router: { back: jest.fn(), canGoBack: jest.fn(() => true), push: jest.fn(), replace: jest.fn() },
}));

jest.mock('react-native-safe-area-context', () => {
  const actual = jest.requireActual<typeof import('react-native-safe-area-context')>('react-native-safe-area-context');
  return { ...actual, useSafeAreaInsets: () => ({ bottom: 0, left: 0, right: 0, top: 0 }) };
});

jest.mock('@/core/db/content/open', () => ({
  openContentDb: jest.fn(() => ({ executor: {} })),
  useContentDb: () => ({ error: null, ready: mockReady.value }),
}));

// Mock the hook's own file, not the layout index: the index re-exports MainShell, whose MiniPlayer imports
// '@/core/layout' again, so requiring the actual index inside its own mock reads it half-built (a cycle).
jest.mock('@/core/layout/useWindowClass', () => {
  const actual = jest.requireActual<typeof import('@/core/layout/useWindowClass')>('@/core/layout/useWindowClass');
  return { ...actual, useWindowClass: () => mockWindowClass.value };
});

jest.mock('../data/hooks', () => ({
  useMyDuas: jest.fn(),
  useDuaCategories: jest.fn(),
  useDuaTopics: jest.fn(),
}));

// Fixture categories and topics: placeholder names only, no dua text. Topic ids are real ids from the shared topic list.
const QURAN: DuaCategory = { id: 'quran', kind: 'quran', titleKey: 'duas.categories.quran', title: null, count: 28, sourceKind: 'duas' };
const BOOK: DuaCategory = {
  id: 'hadithbook:muslim:48',
  kind: 'hadithbook',
  titleKey: null,
  title: 'FIXTURE book',
  count: 3,
  sourceKind: 'hadith',
  bookNumber: '48',
  titleEn: 'FIXTURE book en',
};

function group(index: number): DuaCategory {
  return {
    id: `hadeethenc:${index}`,
    kind: 'hadeethenc',
    titleKey: null,
    title: `FIXTURE group ${index}`,
    count: index,
    sourceKind: 'duas',
  };
}

function topic(id: string, count: number): DuaTopic {
  return { id, count };
}

/** Ten tiles in all: the Quran, a book, and eight HadeethEnc groups. */
const TEN_CATEGORIES: DuaCategory[] = [QURAN, BOOK, ...Array.from({ length: 8 }, (_, index) => group(index + 1))];

/** The tile route ids in tree order, read from the tiles' test IDs (the quran row and the grid's tiles). */
function tileIds(): string[] {
  return screen
    .getAllByRole('button')
    .map((element) => element.props.testID as string | undefined)
    .filter((id): id is string => id !== undefined && id.startsWith('duas-categories-tile-'))
    .map((id) => id.replace('duas-categories-tile-', '').replace(/-body$/, ''));
}

describe('DuasHomeScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockReady.value = true;
    mockWindowClass.value = 'compact';
    mockedDuasHooks.useMyDuas.mockReturnValue([]);
    mockedDuasHooks.useDuaCategories.mockReturnValue([]);
    mockedDuasHooks.useDuaTopics.mockReturnValue([]);
  });

  it('shows the arch with the title as its heading and the note, the search pill, the mine card and favourites', async () => {
    mockedDuasHooks.useDuaCategories.mockReturnValue([QURAN]);
    await renderUi(<DuasHomeScreen />);

    expect(screen.getByRole('header', { name: 'الأدعية' })).toBeOnTheScreen();
    expect(screen.getByText('من القرآن والسنّة، وما تكتبه أنت')).toBeOnTheScreen();
    expect(screen.getByTestId('duas-home-search')).toHaveTextContent('ابحث في الأدعية');
    expect(screen.getByTestId('duas-mine-card')).toBeOnTheScreen();
    expect(screen.getByTestId('duas-home-favorites')).toBeOnTheScreen();
  });

  it('draws no bell and no downloads control in the header', async () => {
    mockedDuasHooks.useDuaCategories.mockReturnValue([QURAN]);
    await renderUi(<DuasHomeScreen />);

    expect(screen.queryByRole('button', { name: /تذكير|التنزيلات|تنزيل/ })).toBeNull();
  });

  it('opens Duas search from the search pill', async () => {
    mockedDuasHooks.useDuaCategories.mockReturnValue([QURAN]);
    await renderUi(<DuasHomeScreen />);

    await fireEvent.press(screen.getByTestId('duas-home-search'));
    expect(router.push).toHaveBeenLastCalledWith('/duas/search');
  });

  it('opens favourites from its button and the mine card from its card', async () => {
    mockedDuasHooks.useDuaCategories.mockReturnValue([QURAN]);
    await renderUi(<DuasHomeScreen />);

    await fireEvent.press(screen.getByTestId('duas-home-favorites'));
    expect(router.push).toHaveBeenLastCalledWith('/duas/favorites');

    await fireEvent.press(screen.getByTestId('duas-mine-card'));
    expect(router.push).toHaveBeenLastCalledWith('/duas/mine');
  });

  describe('loading', () => {
    it('shows the skeleton while the content database opens, with no groups and no mine card', async () => {
      mockReady.value = false;
      mockedDuasHooks.useDuaCategories.mockReturnValue([QURAN]);
      await renderUi(<DuasHomeScreen />);

      expect(screen.getByTestId('duas-home-skeleton')).toBeOnTheScreen();
      expect(screen.queryByTestId('duas-quran-group')).toBeNull();
      expect(screen.queryByTestId('duas-mine-card')).toBeNull();
    });
  });

  describe('unavailable', () => {
    it('shows the unavailable state with no groups, no mine card and no favourites', async () => {
      await renderUi(<DuasHomeScreen />);

      expect(screen.getByRole('header', { name: 'الأدعية غير متاحة بعد' })).toBeOnTheScreen();
      expect(screen.getByText('يتوفر المحتوى عند اكتمال إذن النشر')).toBeOnTheScreen();
      expect(screen.queryByTestId('duas-quran-group')).toBeNull();
      expect(screen.queryByTestId('duas-mine-card')).toBeNull();
      expect(screen.queryByTestId('duas-home-search')).toBeNull();
      expect(screen.queryByTestId('duas-home-favorites')).toBeNull();
    });

    it('renders the unavailable title and body in English', async () => {
      await renderUi(<DuasHomeScreen />, { locale: 'en' });

      expect(screen.getByRole('header', { name: 'Duas are not available yet' })).toBeOnTheScreen();
      expect(screen.getByText('Content will be available once publishing permission is complete')).toBeOnTheScreen();
    });
  });

  describe('groups', () => {
    it('shows the Quranic row under its heading, with its title and count', async () => {
      mockedDuasHooks.useDuaCategories.mockReturnValue([QURAN]);
      await renderUi(<DuasHomeScreen />);

      expect(screen.getByTestId('duas-quran-heading')).toHaveTextContent('القرآن الكريم');
      expect(screen.getByRole('button', { name: 'الأدعية القرآنية، ٢٨ دعاءً' })).toBeOnTheScreen();
    });

    it('opens the Quranic category from its row', async () => {
      mockedDuasHooks.useDuaCategories.mockReturnValue([QURAN]);
      await renderUi(<DuasHomeScreen />);

      await fireEvent.press(screen.getByRole('button', { name: 'الأدعية القرآنية، ٢٨ دعاءً' }));
      expect(router.push).toHaveBeenCalledWith('/duas/category/quran');
    });

    it('draws a book rail under the hadith books heading, one button per book with its name and count', async () => {
      mockedDuasHooks.useDuaCategories.mockReturnValue([BOOK]);
      await renderUi(<DuasHomeScreen />);

      expect(screen.getByTestId('duas-hadith-books-heading')).toHaveTextContent('كتب الحديث');
      expect(screen.getByTestId('duas-book-rail')).toBeOnTheScreen();
      expect(screen.getByRole('button', { name: 'FIXTURE book، ٣ أدعية' })).toBeOnTheScreen();
    });

    it('opens a hadith book from its cover button, by its category route id', async () => {
      mockedDuasHooks.useDuaCategories.mockReturnValue([BOOK]);
      await renderUi(<DuasHomeScreen />);

      await fireEvent.press(screen.getByRole('button', { name: 'FIXTURE book، ٣ أدعية' }));
      expect(router.push).toHaveBeenCalledWith('/duas/category/hadithbook%3Amuslim%3A48');
    });

    it('draws the topics heading, the switch and the topic tiles, with the HadeethEnc groups before the topics', async () => {
      mockedDuasHooks.useDuaCategories.mockReturnValue([group(1)]);
      mockedDuasHooks.useDuaTopics.mockReturnValue([topic('prayer', 2)]);
      await renderUi(<DuasHomeScreen />);

      expect(screen.getByTestId('duas-topics-heading')).toHaveTextContent('المواضيع');
      expect(screen.getByTestId('duas-view-switch')).toBeOnTheScreen();
      expect(tileIds()).toEqual(['hadeethenc:1', 'topic:prayer']);
    });

    it('lists the Quranic duas, then the hadith books, the HadeethEnc groups, then the topics', async () => {
      mockedDuasHooks.useDuaCategories.mockReturnValue([group(1), BOOK, QURAN]);
      mockedDuasHooks.useDuaTopics.mockReturnValue([topic('prayer', 2)]);
      await renderUi(<DuasHomeScreen />);

      expect(tileIds()).toEqual(['quran', 'hadeethenc:1', 'topic:prayer']);
      expect(screen.getByTestId('duas-book-rail-hadithbook:muslim:48')).toBeOnTheScreen();
    });

    it('shows no heading for an empty group', async () => {
      mockedDuasHooks.useDuaTopics.mockReturnValue([topic('prayer', 2)]);
      await renderUi(<DuasHomeScreen />);

      expect(screen.queryByTestId('duas-quran-heading')).toBeNull();
      expect(screen.queryByTestId('duas-hadith-books-heading')).toBeNull();
      expect(screen.getByTestId('duas-topics-heading')).toBeOnTheScreen();
    });

    it('shows a topic with its name from the Azkar topic list and its count', async () => {
      mockedDuasHooks.useDuaTopics.mockReturnValue([topic('prayer', 2)]);
      await renderUi(<DuasHomeScreen />);

      expect(screen.getByRole('button', { name: 'الصلاة، دعاءان' })).toBeOnTheScreen();
    });

    it('shows every topic tile by default, with no expand toggle', async () => {
      mockedDuasHooks.useDuaCategories.mockReturnValue(TEN_CATEGORIES);
      mockedDuasHooks.useDuaTopics.mockReturnValue([topic('prayer', 2), topic('fasting', 1)]);
      await renderUi(<DuasHomeScreen />);

      // The book sits in the rail, not in the grid: the Quranic row, the eight groups and two topics.
      expect(tileIds()).toHaveLength(TEN_CATEGORIES.length - 1 + 2);
      expect(screen.queryByRole('button', { name: /عرض الكل|عرض أقل/ })).toBeNull();
    });

    it('opens a topic on its tile press, by its topic route id', async () => {
      mockedDuasHooks.useDuaTopics.mockReturnValue([topic('prayer', 2)]);
      await renderUi(<DuasHomeScreen />);

      await fireEvent.press(screen.getByRole('button', { name: 'الصلاة، دعاءان' }));
      expect(router.push).toHaveBeenCalledWith('/duas/category/topic%3Aprayer');
    });

    it('shows the hadith book with its fallback name when the book has no Arabic title', async () => {
      mockedDuasHooks.useDuaCategories.mockReturnValue([{ ...BOOK, title: null }]);
      await renderUi(<DuasHomeScreen />);

      expect(screen.getByRole('button', { name: 'كتاب ٤٨، ٣ أدعية' })).toBeOnTheScreen();
    });

    it('shows no source text anywhere on the screen', async () => {
      mockedDuasHooks.useDuaCategories.mockReturnValue(TEN_CATEGORIES);
      await renderUi(<DuasHomeScreen />);

      expect(screen.queryByText(/المصادر|HadeethEnc|حصن المسلم|Hisn|OpenDua/)).toBeNull();
      expect(screen.queryByTestId('duas-source-credit')).toBeNull();
    });

    it('renders the names and the headings in English', async () => {
      mockedDuasHooks.useDuaCategories.mockReturnValue([QURAN, BOOK]);
      mockedDuasHooks.useDuaTopics.mockReturnValue([topic('prayer', 2)]);
      await renderUi(<DuasHomeScreen />, { locale: 'en' });

      expect(screen.getByTestId('duas-quran-heading')).toHaveTextContent('The Quran');
      expect(screen.getByTestId('duas-hadith-books-heading')).toHaveTextContent('Hadith books');
      expect(screen.getByTestId('duas-topics-heading')).toHaveTextContent('Topics');
      expect(screen.getByRole('button', { name: 'Quranic duas, 28 duas' })).toBeOnTheScreen();
    });
  });

  describe('windows', () => {
    it.each(['compact', 'medium', 'expanded'] as const)('uses the 960 pt column in the %s window, and keeps every tile', async (windowClass) => {
      mockWindowClass.value = windowClass;
      mockedDuasHooks.useDuaCategories.mockReturnValue(TEN_CATEGORIES.slice(0, 4));
      await renderUi(<DuasHomeScreen />);

      expect(screen.getByTestId('duas-home-column')).toHaveStyle({ maxWidth: WIDE_COLUMN_MAX_WIDTH });
      expect(tileIds()).toEqual(['quran', 'hadeethenc:1', 'hadeethenc:2']);
      expect(screen.getByTestId('duas-book-rail')).toBeOnTheScreen();
    });
  });
});
