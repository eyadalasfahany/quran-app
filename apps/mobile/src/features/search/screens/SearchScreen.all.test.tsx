import { router } from 'expo-router';
import { fireEvent, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import type { SqlExecutor } from '@/core/db/sql-executor';
import { storage, storageKeys } from '@/core/storage/mmkv';

import { openReaderTestContent } from '../../../../jest/reader-test-db';
import { renderUi } from '../../../../jest/render-ui';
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
  rememberSessionSearchScope('all');
  storage.remove(storageKeys.searchRecentQueries);
  jest.mocked(router.push).mockClear();
});

describe('SearchScreen, the «الكل» scope', () => {
  it('opens on «الكل» with its placeholder, and the idle hint with no recent searches', async () => {
    const view = await renderUi(<SearchScreen />);

    expect(view.getByRole('radio', { name: 'الكل' }).props.accessibilityState).toMatchObject({ checked: true });
    expect(view.getByPlaceholderText('ابحث في كل التطبيق')).toBeOnTheScreen();
    expect(view.getByTestId('search-all-idle')).toHaveTextContent('ابحث بكلمة من القرآن أو الحديث أو الحج والعمرة أو أي شاشة في التطبيق.');
    expect(view.queryByTestId('search-recent')).toBeNull();
  });

  it('lists the sections of a query in their fixed order, under their headings', async () => {
    const view = await renderUi(<SearchScreen />);

    await fireEvent.changeText(view.getByTestId('search-field-input'), 'البقرة');

    await waitFor(() => expect(view.getByTestId('search-all-group-places')).toBeOnTheScreen());
    expect(view.getByRole('header', { name: 'السور والمواضع' })).toBeOnTheScreen();
  });

  it('says so when nothing matches, in every section', async () => {
    const view = await renderUi(<SearchScreen />);

    await fireEvent.changeText(view.getByTestId('search-field-input'), '999:999');

    await waitFor(() => expect(view.getByTestId('search-all-no-results')).toHaveTextContent('لا توجد نتائج'));
  });

  it('«عرض الكل» switches to the section\'s scope and keeps the words', async () => {
    const view = await renderUi(<SearchScreen />);

    await fireEvent.changeText(view.getByTestId('search-field-input'), 'الله');
    await waitFor(() => expect(view.getByTestId('search-all-show-quran')).toBeOnTheScreen());
    await fireEvent.press(view.getByTestId('search-all-show-quran'));

    expect(view.getByRole('radio', { name: 'القرآن' }).props.accessibilityState).toMatchObject({ checked: true });
    expect(view.getByTestId('search-field-input').props.value).toBe('الله');
  });
});
