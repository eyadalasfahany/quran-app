import { router } from 'expo-router';
import { fireEvent, waitFor, within } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { Platform } from 'react-native';

import type { SqlExecutor } from '@/core/db/sql-executor';
import { storage, storageKeys } from '@/core/storage/mmkv';
import { themes } from '@/core/theme';

import { openReaderTestContent } from '../../../../jest/reader-test-db';
import { flatStyle, locales, renderUi } from '../../../../jest/render-ui';
import { rememberSessionSearchScope } from '../searchScope';
import { SearchScreen } from './SearchScreen';

// Records the props the avoiding view is given: React Native strips `behavior` before the host view, so the tree can't show it.
const mockKeyboardAvoiding = jest.fn();

jest.mock('react-native/Libraries/Components/Keyboard/KeyboardAvoidingView', () => {
  const { createElement } = jest.requireActual<typeof import('react')>('react');
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  return {
    __esModule: true,
    default: (props: { children?: ReactNode; testID?: string }) => {
      mockKeyboardAvoiding(props);
      return createElement(View, { testID: props.testID }, props.children);
    },
  };
});

jest.mock('react-native-safe-area-context', () => {
  const actual = jest.requireActual<typeof import('react-native-safe-area-context')>('react-native-safe-area-context');
  return { ...actual, useSafeAreaInsets: () => ({ bottom: 0, left: 0, right: 0, top: 59 }) };
});

jest.mock('expo-router', () => ({
  router: { back: jest.fn(), canGoBack: jest.fn(() => true), push: jest.fn(), replace: jest.fn() },
}));

let mockExecutor: SqlExecutor | undefined;

jest.mock('@/core/db/content/open', () => ({
  openContentDb: () => {
    if (mockExecutor === undefined) {
      throw new Error('openContentDb is unavailable under Jest.');
    }
    return { db: {}, executor: mockExecutor };
  },
  useContentDb: () => ({ error: null, ready: true }),
}));

let seeded: SqlExecutor;

beforeAll(async () => {
  seeded = (await openReaderTestContent()).executor;
});

beforeEach(() => {
  mockExecutor = seeded;
  // The Quran tests start on the Quran scope; «الكل» is the default (ADR 0159 §1).
  rememberSessionSearchScope('quran');
  storage.remove(storageKeys.searchRecentQueries);
  jest.mocked(router.push).mockClear();
});

describe('SearchScreen', () => {
  it('opens on the search bar, field and Cancel, with no hint line and no title (the Search frame)', async () => {
    const view = await renderUi(<SearchScreen />);

    expect(flatStyle(view.getByTestId('screen-search').props.style)).toMatchObject({
      backgroundColor: themes.light.colors.surface,
      paddingTop: 59,
    });
    expect(view.queryByRole('header', { name: 'البحث' })).toBeNull();
    expect(view.getByTestId('search-field-input')).toBeOnTheScreen();
    expect(view.getByRole('button', { name: 'إلغاء' })).toBeOnTheScreen();
    expect(view.queryByText('ابحث بالآية، رقم السورة، أو اسمها')).toBeNull();
  });

  it('invites typing before a query, with no recent searches', async () => {
    const view = await renderUi(<SearchScreen />);

    expect(view.getByTestId('search-empty')).toHaveTextContent(
      'ابحث بكلمة أو سورة أو رقم، أو اكتب «جزء ٥».',
    );
    expect(view.queryByTestId('search-recent')).toBeNull();
  });

  it('lists recent searches and runs one when it is picked', async () => {
    storage.set(storageKeys.searchRecentQueries, JSON.stringify(['2:255']));
    const view = await renderUi(<SearchScreen />);

    await fireEvent.press(view.getByTestId('search-recent-2:255'));

    await waitFor(() => expect(view.getByTestId('search-results')).toBeOnTheScreen());
    expect(view.getByTestId('search-field-input').props.value).toBe('2:255');
  });

  it('opens a verse found by its key', async () => {
    const view = await renderUi(<SearchScreen />);

    await fireEvent.changeText(view.getByTestId('search-field-input'), '2:255');
    await waitFor(() => expect(view.getByTestId('search-results')).toBeOnTheScreen());
    await fireEvent.press(view.getByRole('button', { name: /البقرة · ٢٥٥/ }));

    expect(router.push).toHaveBeenCalledWith('/read/2:255');
  });

  it('finds a surah by its Arabic name', async () => {
    const view = await renderUi(<SearchScreen />);

    await fireEvent.changeText(view.getByTestId('search-field-input'), 'البقرة');

    await waitFor(() => expect(view.getByTestId('search-surah-2')).toBeOnTheScreen());
  });

  it('says so when nothing matches', async () => {
    const view = await renderUi(<SearchScreen />);

    await fireEvent.changeText(view.getByTestId('search-field-input'), '999:999');

    await waitFor(() => expect(view.getByTestId('search-no-results')).toHaveTextContent('لا توجد نتائج'));
    expect(view.queryByTestId('search-empty')).toBeNull();
  });

  describe('keyboard in a short window', () => {
    let platformOS: { restore: () => void } | undefined;
    afterEach(() => {
      platformOS?.restore();
      platformOS = undefined;
    });

    it('lifts the column with padding on iOS, so the results stay in view with the keyboard up', async () => {
      platformOS = jest.replaceProperty(Platform, 'OS', 'ios');
      const view = await renderUi(<SearchScreen />);

      // React Native keeps the behaviour prop off the host view, so the avoiding view is recorded by a thin mock.
      expect(mockKeyboardAvoiding).toHaveBeenLastCalledWith(expect.objectContaining({ behavior: 'padding' }));
      expect(view.getByTestId('search-keyboard')).toBeOnTheScreen();
    });

    it('uses the shared Android avoider, not React Native’s', async () => {
      platformOS = jest.replaceProperty(Platform, 'OS', 'android');
      mockKeyboardAvoiding.mockClear();
      const view = await renderUi(<SearchScreen />);

      expect(mockKeyboardAvoiding).not.toHaveBeenCalled();
      expect(view.getByTestId('search-keyboard')).toBeOnTheScreen();
    });

    it('keeps the search field inside the avoiding view, so it stays visible while the results scroll', async () => {
      const view = await renderUi(<SearchScreen />);

      expect(within(view.getByTestId('search-keyboard')).getByTestId('search-field-input')).toBeOnTheScreen();
    });
  });

  it.each(locales)('leaves search through Cancel in %s', async (locale) => {
    const view = await renderUi(<SearchScreen />, { locale });

    await fireEvent.press(view.getByRole('button', { name: locale === 'ar' ? 'إلغاء' : 'Cancel' }));
    expect(router.back).toHaveBeenCalled();
    expect(view.getByLabelText(locale === 'ar' ? 'ابحث بآية أو سورة أو رقمها' : 'Search by ayah, surah, or number')).toBeOnTheScreen();
  });
});

describe('SearchScreen grouping chips', () => {
  it('shows the chips for a number and a word, and hides them when idle and for a verse key', async () => {
    const view = await renderUi(<SearchScreen />);
    expect(view.queryByTestId('search-filter')).toBeNull();

    await fireEvent.changeText(view.getByTestId('search-field-input'), '٥');
    await waitFor(() => expect(view.getByTestId('search-filter-juz')).toBeOnTheScreen());

    await fireEvent.changeText(view.getByTestId('search-field-input'), 'الرحمن');
    await waitFor(() => expect(view.getByTestId('search-filter-juz')).toBeOnTheScreen());

    await fireEvent.changeText(view.getByTestId('search-field-input'), '2:255');
    await waitFor(() => expect(view.queryByTestId('search-filter')).toBeNull());
  });

  it('groups the word by juz when الجزء is chosen', async () => {
    const view = await renderUi(<SearchScreen />);
    await fireEvent.changeText(view.getByTestId('search-field-input'), 'الرحمن');
    await waitFor(() => expect(view.getByTestId('search-results')).toBeOnTheScreen());

    await fireEvent.press(view.getByRole('radio', { name: 'الجزء' }));

    await waitFor(() => expect(view.getByText(/^الجزء ١ · /)).toBeOnTheScreen());
  });

  it('keeps the chips when the chosen grouping has no results, so the reader can switch back', async () => {
    const view = await renderUi(<SearchScreen />);
    await fireEvent.changeText(view.getByTestId('search-field-input'), '200');
    await waitFor(() => expect(view.getByTestId('search-place-rub')).toBeOnTheScreen());

    await fireEvent.press(view.getByRole('radio', { name: 'السورة' }));

    await waitFor(() => expect(view.getByTestId('search-no-results')).toBeOnTheScreen());
    expect(view.getByTestId('search-filter-surah')).toBeOnTheScreen();
    await fireEvent.press(view.getByTestId('search-filter-all'));
    await waitFor(() => expect(view.getByTestId('search-place-rub')).toBeOnTheScreen());
  });

  it('goes back to All when the query is cleared', async () => {
    const view = await renderUi(<SearchScreen />);
    await fireEvent.changeText(view.getByTestId('search-field-input'), '٥');
    await waitFor(() => expect(view.getByTestId('search-filter-juz')).toBeOnTheScreen());
    await fireEvent.press(view.getByRole('radio', { name: 'الجزء' }));

    await fireEvent.changeText(view.getByTestId('search-field-input'), '');
    await fireEvent.changeText(view.getByTestId('search-field-input'), '٥');

    await waitFor(() =>
      expect(view.getByTestId('search-filter-all').props.accessibilityState).toMatchObject({ checked: true }),
    );
  });

  it('opens the first ayah of a juz place from its row', async () => {
    const view = await renderUi(<SearchScreen />);
    await fireEvent.changeText(view.getByTestId('search-field-input'), 'جزء ٥');

    await waitFor(() => expect(view.getByTestId('search-place-juz')).toBeOnTheScreen());
    await fireEvent.press(view.getByTestId('search-place-juz'));

    expect(router.push).toHaveBeenCalledWith('/read/4:24');
  });
});
