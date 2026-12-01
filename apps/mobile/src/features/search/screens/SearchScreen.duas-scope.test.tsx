import { router } from 'expo-router';
import { fireEvent, waitFor } from '@testing-library/react-native';

import { storage, storageKeys } from '@/core/storage/mmkv';
import { useDuaCaptions, useDuaSearch, useDuasAvailable } from '@/features/duas/data/hooks';
import { clearDuasRecentSearches, readDuasRecentSearches } from '@/features/duas/data/recent-searches';
import type { DuaSearchResult } from '@/features/duas/data/search';
import { rememberSessionSearchScope } from '@/features/search/searchScope';

import { renderUi } from '../../../../jest/render-ui';
import { SearchScreen } from './SearchScreen';

// The Duas scope is tested against the Duas hooks, not a database: the Quran and Azkar searches are not reached here.
jest.mock('react-native-safe-area-context', () => {
  const actual = jest.requireActual<typeof import('react-native-safe-area-context')>('react-native-safe-area-context');
  return { ...actual, useSafeAreaInsets: () => ({ bottom: 0, left: 0, right: 0, top: 0 }) };
});

jest.mock('expo-router', () => ({
  router: { back: jest.fn(), push: jest.fn() },
}));

jest.mock('@/core/db/content/open', () => ({
  openContentDb: () => {
    throw new Error('openContentDb is unavailable under Jest.');
  },
  useContentDb: () => ({ error: null, ready: true }),
}));

jest.mock('@/features/azkar/data', () => ({
  useAzkarAvailable: jest.fn(() => false),
  useAzkarCategories: jest.fn(() => []),
  useAzkarSearch: jest.fn(() => ({ entries: [], categoryIds: [] })),
  useQuranReferenceLabel: () => () => null,
}));

jest.mock('@/features/duas/data/hooks', () => ({
  useDuasAvailable: jest.fn(() => false),
  useDuaSearch: jest.fn(() => ({ categories: [], duas: [] })),
  useDuaCaptions: jest.fn(() => new Map()),
}));

// Placeholder names and text only: no dua or Quran text is used here.
const RESULT: DuaSearchResult = {
  categories: [
    {
      category: { id: 'topic:fixture-topic', kind: 'topic', titleKey: null, title: 'FIXTURE topic', count: 1, sourceKind: 'azkar' },
      label: 'FIXTURE topic',
      highlight: null,
    },
  ],
  duas: [
    {
      kind: 'sourced',
      key: 'sourced:masnun:fixture-1',
      duaKey: 'masnun:fixture-1',
      categoryId: null,
      preview: 'نص تجريبي ١ — ليس دعاءً',
      highlight: null,
    },
  ],
};

const ANY_QUERY = 'تجريبي';

describe('SearchScreen, the Duas scope', () => {
  beforeEach(() => {
    jest.mocked(router.push).mockClear();
    jest.mocked(useDuasAvailable).mockReturnValue(true);
    jest.mocked(useDuaSearch).mockReturnValue({ categories: [], duas: [] });
    jest.mocked(useDuaCaptions).mockReturnValue(new Map());
    rememberSessionSearchScope('quran');
    storage.remove(storageKeys.searchRecentQueries);
    clearDuasRecentSearches();
  });

  it('shows the Duas chip with Duas content', async () => {
    const view = await renderUi(<SearchScreen />);

    expect(view.getByText('الأدعية')).toBeOnTheScreen();
  });

  it('hides the Duas chip without Duas content', async () => {
    jest.mocked(useDuasAvailable).mockReturnValue(false);
    const view = await renderUi(<SearchScreen />);

    expect(view.queryByText('الأدعية')).toBeNull();
  });

  it('switches to the Duas placeholder and runs the Duas search for the debounced query', async () => {
    const view = await renderUi(<SearchScreen />);

    await fireEvent.changeText(view.getByTestId('search-field-input'), ANY_QUERY);
    await fireEvent.press(view.getByText('الأدعية'));

    expect(view.getByPlaceholderText('ابحث في الأدعية')).toBeOnTheScreen();
    await waitFor(() => expect(useDuaSearch).toHaveBeenLastCalledWith(ANY_QUERY));
  });

  it('lists the matching categories, then the matching duas', async () => {
    jest.mocked(useDuaSearch).mockReturnValue(RESULT);
    const view = await renderUi(<SearchScreen />);

    await fireEvent.changeText(view.getByTestId('search-field-input'), ANY_QUERY);
    await fireEvent.press(view.getByText('الأدعية'));

    await waitFor(() => expect(view.getByTestId('search-duas-results-category-topic:fixture-topic')).toBeOnTheScreen());
    expect(view.getByTestId('search-duas-results-result-1')).toBeOnTheScreen();
    expect(view.queryByTestId('search-results')).toBeNull();
  });

  it('opens a category on its Duas page, and a dua at its detail, and remembers the query', async () => {
    jest.mocked(useDuaSearch).mockReturnValue(RESULT);
    const view = await renderUi(<SearchScreen />);

    await fireEvent.changeText(view.getByTestId('search-field-input'), ANY_QUERY);
    await fireEvent.press(view.getByText('الأدعية'));
    await waitFor(() => expect(view.getByTestId('search-duas-results-category-topic:fixture-topic')).toBeOnTheScreen());

    await fireEvent.press(view.getByTestId('search-duas-results-category-topic:fixture-topic'));
    expect(router.push).toHaveBeenLastCalledWith('/duas/category/topic%3Afixture-topic');

    await fireEvent.press(view.getByTestId('search-duas-results-result-1'));
    expect(router.push).toHaveBeenLastCalledWith('/duas/sourced/masnun%3Afixture-1');
    expect(readDuasRecentSearches()).toEqual([ANY_QUERY]);
  });

  it('says so when no category or dua matches, and not the Quran message', async () => {
    const view = await renderUi(<SearchScreen />);

    await fireEvent.changeText(view.getByTestId('search-field-input'), 'لا شيء');
    await fireEvent.press(view.getByText('الأدعية'));

    await waitFor(() => expect(view.getByTestId('search-duas-no-results')).toBeOnTheScreen());
    expect(view.getByText('لا توجد نتائج مطابقة')).toBeOnTheScreen();
    expect(view.queryByTestId('search-no-results')).toBeNull();
  });
});
