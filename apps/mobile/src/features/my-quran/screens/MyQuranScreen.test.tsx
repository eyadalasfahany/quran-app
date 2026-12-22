import { fireEvent } from '@testing-library/react-native';
import { router } from 'expo-router';
import { Platform } from 'react-native';

import { renderUi } from '../../../../jest/render-ui';
import { press } from '../../../../jest/azkar-ui-fixtures';
import { tabContentClearance } from '@/core/layout/tab-bar-clearance';
import { useSavedHadithItems } from '@/features/hadith/personal';
import type { SavedHadithItem } from '@/features/hadith/personal/model';
import { PLACEHOLDER_TEXT } from '../../../../jest/hadith-ui-fixtures';
import { resolveSavedVerses } from '../data/saved-items';
import { MyQuranScreen } from './MyQuranScreen';

jest.mock('react-native-safe-area-context', () => {
  const actual = jest.requireActual<typeof import('react-native-safe-area-context')>('react-native-safe-area-context');
  return {
    ...actual,
    useSafeAreaInsets: () => ({ bottom: 0, left: 0, right: 0, top: 0 }),
  };
});

jest.mock('expo-router', () => ({
  router: { navigate: jest.fn(), push: jest.fn() },
  useFocusEffect: () => undefined,
}));

// The dashboard reads activity from the user database; the test database is empty, so the dashboard shows its first-use state.
jest.mock('@/core/db/user/open', () => ({
  ...jest.requireActual<typeof import('@/core/db/user/open')>('@/core/db/user/open'),
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  openUserDb: () => ({ executor: require('../../../../jest/azkar-test-db').openAzkarUserDb().executor }),
}));

jest.mock('@/core/db/content/open', () => ({
  openContentDb: () => ({ executor: {} }),
  useContentDb: () => ({ error: null, ready: true }),
}));

type MockBookmark = { id: string; verseId: number; kind: 'verse' | 'page'; page: number | null; clientUpdatedAt: number };
const mockBookmarks: { data: MockBookmark[] } = { data: [] };

jest.mock('@/features/library/data', () => ({
  deleteBookmark: jest.fn(),
  restoreBookmark: jest.fn(),
  setHighlight: jest.fn(),
  useAllHighlights: () => ({ data: [] }),
  useAllNotes: () => ({ data: [] }),
  useBookmarks: () => ({ data: mockBookmarks.data }),
}));

jest.mock('../data/saved-items', () => ({
  resolveSavedVerses: jest.fn(() => []),
}));

jest.mock('@/features/hadith/personal', () => ({
  useSavedHadithItems: jest.fn(() => []),
}));

jest.mock('@/features/khatma/data', () => ({
  ...jest.requireActual<typeof import('@/features/khatma/data')>('@/features/khatma/data'),
  useActivePlans: () => ({ data: [] }),
  useActivePlanLogs: () => ({ data: [] }),
  usePlanLogs: () => ({ data: [] }),
}));

describe('MyQuranScreen', () => {
  beforeEach(() => {
    mockBookmarks.data = [];
    jest.mocked(resolveSavedVerses).mockReturnValue([]);
    jest.mocked(router.push).mockClear();
    jest.mocked(router.navigate).mockClear();
    jest.mocked(useSavedHadithItems).mockReturnValue([]);
  });

  // Placeholder hadith, never real text: the fixture marks it as not a hadith.
  const savedHadith: SavedHadithItem = {
    saved: { collectionSlug: 'bukhari', hadithNumber: '2', bookNumber: '2', unverified: false, createdAt: 1 },
    collection: { slug: 'bukhari', number: 1, titleAr: '[اسم المجموعة]', titleEn: '[Collection name]', attributionAr: '', attributionEn: '' },
    book: { id: 7, bookNumber: '2', titleAr: '[اسم الكتاب]', titleEn: '[Book name]' },
    hadith: {
      resourceId: -1,
      id: 1,
      bookId: 7,
      chapterId: null,
      hadithNumber: '2',
      arabicNumber: null,
      position: 1,
      textAr: PLACEHOLDER_TEXT,
      collection: { slug: 'bukhari', number: 1, titleAr: '[اسم المجموعة]', titleEn: '[Collection name]', attributionAr: '', attributionEn: '' },
      book: { id: 7, bookNumber: '2', titleAr: '[اسم الكتاب]', titleEn: '[Book name]', position: 1 },
      chapter: null,
      sourceUrl: null,
    },
    openNumber: '2',
  };

  it('shows the Quran and Hadith kinds only on the bookmarks section, and Quran is the default', async () => {
    const view = await renderUi(<MyQuranScreen />);
    await press(view.getByRole('tab', { name: 'العلامات' }));

    expect(view.getByRole('radio', { name: 'الحديث' })).toBeOnTheScreen();
    expect(view.getByText('لا توجد علامات بعد')).toBeOnTheScreen();

    await press(view.getByRole('tab', { name: 'التظليلات' }));
    await view.findByText('لا توجد تظليلات بعد');
    expect(view.queryByRole('radio', { name: 'الحديث' })).toBeNull();

    await press(view.getByRole('tab', { name: 'العلامات' }));
    expect(view.getByRole('radio', { name: 'القرآن' }).props.accessibilityState).toMatchObject({ checked: true });
  });

  it('pressing الحديث shows the saved hadith list, and a row opens the reader', async () => {
    jest.mocked(useSavedHadithItems).mockReturnValue([savedHadith]);
    const view = await renderUi(<MyQuranScreen />);
    await press(view.getByRole('tab', { name: 'العلامات' }));

    await press(view.getByRole('radio', { name: 'الحديث' }));

    expect(view.queryByText('لا توجد علامات بعد')).toBeNull();
    await press(view.getByTestId('my-quran-saved-hadith-row-0'));
    expect(router.push).toHaveBeenCalledWith('/hadith/bukhari/hadith/2');
  });

  it('the empty hadith state browses the hadith home by push', async () => {
    const view = await renderUi(<MyQuranScreen />);
    await press(view.getByRole('tab', { name: 'العلامات' }));

    await press(view.getByRole('radio', { name: 'الحديث' }));
    await press(view.getByRole('button', { name: 'تصفّح المجموعات' }));

    expect(router.push).toHaveBeenCalledWith('/hadith');
  });

  it('opens on «لوحتي», the dashboard, drawn from an empty database as calm zeros', async () => {
    const view = await renderUi(<MyQuranScreen />);

    expect(view.getByRole('tab', { name: 'لوحتي' })).toBeSelected();
    expect(await view.findByTestId('today-card')).toBeOnTheScreen();
    expect(view.getByTestId('my-quran-dashboard')).toBeOnTheScreen();
    expect(view.getByTestId('other-activity-listen')).toBeOnTheScreen();
  });

  it('reaches every chip, and «لوحتي» comes back to the dashboard', async () => {
    const view = await renderUi(<MyQuranScreen />);

    for (const label of ['العلامات', 'التظليلات', 'الملاحظات', 'الختمة']) {
      await press(view.getByRole('tab', { name: label }));
      expect(view.getByRole('tab', { name: label })).toBeSelected();
    }
    await press(view.getByRole('tab', { name: 'لوحتي' }));
    expect(view.getByTestId('my-quran-dashboard')).toBeOnTheScreen();
  });

  it('opens the streak, the badges, the khatma and each other part of the app from the dashboard', async () => {
    const view = await renderUi(<MyQuranScreen />);
    await view.findByTestId('today-card');

    await press(view.getByTestId('today-card-streak'));
    expect(router.push).toHaveBeenLastCalledWith('/rewards/streak');

    await press(view.getByTestId('dashboard-tiles-badges'));
    expect(router.push).toHaveBeenLastCalledWith('/rewards');

    await press(view.getByTestId('dashboard-tiles-khatma'));
    expect(router.push).toHaveBeenLastCalledWith('/khatma');

    await press(view.getByTestId('other-activity-hadith'));
    expect(router.push).toHaveBeenLastCalledWith('/hadith');

    await press(view.getByTestId('other-activity-sibha'));
    expect(router.push).toHaveBeenLastCalledWith('/sibha');
  });

  it('the first-use invitation opens the mushaf', async () => {
    const view = await renderUi(<MyQuranScreen />);
    await view.findByTestId('statistics-card-invite');

    await press(view.getByRole('button', { name: 'افتح المصحف' }));

    expect(router.navigate).toHaveBeenCalledWith('/(main)/(mushaf)');
  });

  it('renders «مصحفي» with the settings gear, and the gear opens settings', async () => {
    const view = await renderUi(<MyQuranScreen />);

    expect(view.getByRole('header', { name: 'مصحفي' })).toBeOnTheScreen();

    fireEvent.press(view.getByRole('button', { name: 'الإعدادات' }));

    expect(router.push).toHaveBeenCalledWith('/settings');
  });

  it('switches sections with the chips', async () => {
    const view = await renderUi(<MyQuranScreen />);

    // State updates flush on the microtask queue (React 19), so the new section is awaited.
    await press(view.getByRole('tab', { name: 'العلامات' }));
    expect(view.getByText('لا توجد علامات بعد')).toBeOnTheScreen();

    fireEvent.press(view.getByRole('tab', { name: 'التظليلات' }));
    await view.findByText('لا توجد تظليلات بعد');

    fireEvent.press(view.getByRole('tab', { name: 'الملاحظات' }));
    await view.findByText('لا توجد ملاحظات بعد');
  });

  it('navigates to the mushaf tab from an empty state', async () => {
    const view = await renderUi(<MyQuranScreen />);
    await press(view.getByRole('tab', { name: 'العلامات' }));

    fireEvent.press(view.getByRole('button', { name: 'افتح المصحف' }));

    expect(router.navigate).toHaveBeenCalledWith('/(main)/(mushaf)');
  });

  it('pads the list end by the tab bar footprint plus the page gap, so the last row clears the bar', async () => {
    const originalOs = Platform.OS;
    Object.defineProperty(Platform, 'OS', { configurable: true, get: () => 'ios' });
    try {
      const view = await renderUi(<MyQuranScreen />);

      expect(view.getByTestId('screen-my-quran-list').props.contentContainerStyle.paddingBottom).toBe(
        tabContentClearance('ios', 0) + 16,
      );
    } finally {
      Object.defineProperty(Platform, 'OS', { configurable: true, get: () => originalOs });
    }
  });

  it('draws every saved ayah as its own bookmark row, and removing one keeps the rest', async () => {
    const verseFor = (verseNumber: number, verseId: number, verseKey: string) =>
      ({ id: verseId, verseKey, verseNumber, chapterId: 2, juz: 1, page: 2 }) as never;
    mockBookmarks.data = [
      { id: 'bookmark-a', verseId: 262, kind: 'verse', page: null, clientUpdatedAt: 20 },
      { id: 'bookmark-b', verseId: 1, kind: 'verse', page: null, clientUpdatedAt: 10 },
    ];
    jest.mocked(resolveSavedVerses).mockReturnValue([
      { row: mockBookmarks.data[0], verse: verseFor(255, 262, '2:255'), chapter: undefined },
      { row: mockBookmarks.data[1], verse: verseFor(1, 1, '2:1'), chapter: undefined },
    ] as never);

    const view = await renderUi(<MyQuranScreen />);
    await press(view.getByRole('tab', { name: 'العلامات' }));

    expect(view.getByTestId('bookmark-list-row-bookmark-a')).toBeOnTheScreen();
    expect(view.getByTestId('bookmark-list-row-bookmark-b')).toBeOnTheScreen();
    expect(view.getByRole('button', { name: 'إزالة العلامة: 2:255 · الآية ٢٥٥' })).toBeOnTheScreen();
    expect(view.getByRole('button', { name: 'إزالة العلامة: 2:1 · الآية ١' })).toBeOnTheScreen();
  });

  it('offers an undo after a bookmark removal, restores that row, and a second removal replaces the bar', async () => {
    const { restoreBookmark, deleteBookmark } = jest.requireMock<typeof import('@/features/library/data')>('@/features/library/data');
    const verseFor = (verseNumber: number, verseId: number, verseKey: string) =>
      ({ id: verseId, verseKey, verseNumber, chapterId: 2, juz: 1, page: 2 }) as never;
    mockBookmarks.data = [
      { id: 'bookmark-a', verseId: 262, kind: 'verse', page: null, clientUpdatedAt: 20 },
      { id: 'bookmark-b', verseId: 1, kind: 'verse', page: null, clientUpdatedAt: 10 },
    ];
    jest.mocked(resolveSavedVerses).mockReturnValue([
      { row: mockBookmarks.data[0], verse: verseFor(255, 262, '2:255'), chapter: undefined },
      { row: mockBookmarks.data[1], verse: verseFor(1, 1, '2:1'), chapter: undefined },
    ] as never);

    const view = await renderUi(<MyQuranScreen />);
    await press(view.getByRole('tab', { name: 'العلامات' }));
    await press(view.getByRole('button', { name: 'إزالة العلامة: 2:255 · الآية ٢٥٥' }));

    expect(deleteBookmark).toHaveBeenCalledWith('bookmark-a', undefined);
    expect(view.getByTestId('my-quran-undo')).toHaveTextContent(/أُزيلت علامة 2:255 · الآية ٢٥٥/);

    await press(view.getByRole('button', { name: 'تراجع' }));
    expect(restoreBookmark).toHaveBeenCalledWith('bookmark-a');
    expect(view.queryByTestId('my-quran-undo')).toBeNull();

    await press(view.getByRole('button', { name: 'إزالة العلامة: 2:255 · الآية ٢٥٥' }));
    await press(view.getByRole('button', { name: 'إزالة العلامة: 2:1 · الآية ١' }));
    expect(view.getAllByTestId('my-quran-undo')).toHaveLength(1);
    expect(view.getByTestId('my-quran-undo')).toHaveTextContent(/أُزيلت علامة 2:1 · الآية ١/);
  });
});
