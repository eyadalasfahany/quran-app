import { fireEvent } from '@testing-library/react-native';

import { listBookmarks, toggleBookmark, type UserStore } from '@/features/library/data';
import type { ChapterRecord } from '@/features/reader/data/chapters';
import type { VerseRecord } from '@/features/reader/data/verses';

import type { SavedBookmarkItem } from '../data/saved-items';

import { locales, renderUi } from '../../../../jest/render-ui';
import { openUserTestStore } from '../../../../jest/user-test-db';
import { BookmarkListCard } from './BookmarkListCard';

const chapter: ChapterRecord = {
  bismillahImlaei: null,
  bismillahPre: 1,
  bismillahText: null,
  id: 2,
  nameArabic: 'البقرة',
  nameEn: 'The Cow',
  nameSimple: 'Al-Baqarah',
  pageEnd: 49,
  pageStart: 2,
  revelationOrder: 87,
  revelationPlace: 'madinah',
  versesCount: 286,
};

const openingChapter: ChapterRecord = {
  ...chapter,
  id: 1,
  nameArabic: 'الفاتحة',
  nameEn: 'The Opening',
  nameSimple: 'Al-Fatihah',
  pageEnd: 1,
  pageStart: 1,
  versesCount: 7,
};

const openingVerse: VerseRecord = {
  chapterId: 1,
  hizb: 1,
  id: 1,
  juz: 1,
  page: 1,
  rubElHizb: 1,
  sajdah: 'none',
  textImlaei: null,
  textIndopak: null,
  textSearch: '',
  textUthmani: 'بِسْمِ ٱللَّهِ',
  textUthmaniTajweed: null,
  verseKey: '1:1',
  verseNumber: 1,
};

const verse: VerseRecord = {
  chapterId: 2,
  hizb: 1,
  id: 262,
  juz: 3,
  page: 42,
  rubElHizb: 1,
  sajdah: 'none',
  textImlaei: null,
  textIndopak: null,
  textSearch: '',
  textUthmani: 'ٱللَّهُ لَآ إِلَٰهَ إِلَّا هُوَ',
  textUthmaniTajweed: null,
  verseKey: '2:255',
  verseNumber: 255,
};

/** Builds the joined items the screen passes in, from the bookmark rows the store holds (newest first). */
function itemsFor(store: UserStore): SavedBookmarkItem[] {
  return listBookmarks(store).map((row) =>
    row.verseId === 1
      ? { row, verse: openingVerse, chapter: openingChapter }
      : { row, verse, chapter },
  );
}

describe('BookmarkListCard', () => {
  it.each(locales)('draws the empty state with the open-mushaf action (%s)', async (locale) => {
    const onOpenMushaf = jest.fn();
    const view = await renderUi(
      <BookmarkListCard items={[]} onOpenMushaf={onOpenMushaf} onOpenVerse={jest.fn()} />,
      { locale },
    );

    expect(view.getByText(locale === 'ar' ? 'لا توجد علامات بعد' : 'No bookmarks yet')).toBeOnTheScreen();

    fireEvent.press(view.getByRole('button', { name: locale === 'ar' ? 'افتح المصحف' : 'Open the Mushaf' }));

    expect(onOpenMushaf).toHaveBeenCalledTimes(1);
  });

  it('shows the one bookmark with its page and juz, and opens the reader on press', async () => {
    const { store } = openUserTestStore();
    toggleBookmark(262, store);
    const onOpenVerse = jest.fn();
    const view = await renderUi(
      <BookmarkListCard items={itemsFor(store)} onOpenMushaf={jest.fn()} onOpenVerse={onOpenVerse} store={store} />,
    );

    fireEvent.press(view.getByRole('button', { name: 'البقرة · الآية ٢٥٥, صفحة ٤٢ · الجزء ٣' }));

    expect(onOpenVerse).toHaveBeenCalledWith('2:255');
  });

  it('draws every bookmark as its own row, newest first, and opens the tapped one', async () => {
    const { store } = openUserTestStore();
    toggleBookmark(262, { db: store.db, now: () => 10, uuid: () => 'bookmark-a' });
    toggleBookmark(1, { db: store.db, now: () => 20, uuid: () => 'bookmark-b' });
    const onOpenVerse = jest.fn();
    const view = await renderUi(
      <BookmarkListCard items={itemsFor(store)} onOpenMushaf={jest.fn()} onOpenVerse={onOpenVerse} store={store} />,
    );

    expect(view.getByTestId('bookmark-list-row-bookmark-b')).toBeOnTheScreen();
    expect(view.getByTestId('bookmark-list-row-bookmark-a')).toBeOnTheScreen();
    expect(view.getByRole('button', { name: 'الفاتحة · الآية ١, صفحة ١ · الجزء ١' })).toBeOnTheScreen();

    fireEvent.press(view.getByRole('button', { name: 'البقرة · الآية ٢٥٥, صفحة ٤٢ · الجزء ٣' }));

    expect(onOpenVerse).toHaveBeenCalledWith('2:255');
  });

  it('names each ayah in its remove button, in Arabic', async () => {
    const { store } = openUserTestStore();
    toggleBookmark(262, { db: store.db, now: () => 10, uuid: () => 'bookmark-a' });
    toggleBookmark(1, { db: store.db, now: () => 20, uuid: () => 'bookmark-b' });
    const view = await renderUi(
      <BookmarkListCard items={itemsFor(store)} onOpenMushaf={jest.fn()} onOpenVerse={jest.fn()} store={store} />,
    );

    expect(view.getByRole('button', { name: 'إزالة العلامة: الفاتحة · الآية ١' })).toBeOnTheScreen();
    expect(view.getByRole('button', { name: 'إزالة العلامة: البقرة · الآية ٢٥٥' })).toBeOnTheScreen();
  });

  it('names each ayah in its remove button, in English', async () => {
    const { store } = openUserTestStore();
    toggleBookmark(262, { db: store.db, now: () => 10, uuid: () => 'bookmark-a' });
    const view = await renderUi(
      <BookmarkListCard items={itemsFor(store)} onOpenMushaf={jest.fn()} onOpenVerse={jest.fn()} store={store} />,
      { locale: 'en' },
    );

    expect(view.getByRole('button', { name: 'Remove bookmark: Al-Baqarah · Ayah 255' })).toBeOnTheScreen();
    expect(view.getByRole('button', { name: /^Al-Baqarah · Ayah 255,/ })).toBeOnTheScreen();
    expect(view.queryByText(/البقرة/)).toBeNull();
  });

  it('removes only the tapped bookmark and keeps the other', async () => {
    const { store } = openUserTestStore();
    toggleBookmark(262, { db: store.db, now: () => 10, uuid: () => 'bookmark-a' });
    toggleBookmark(1, { db: store.db, now: () => 20, uuid: () => 'bookmark-b' });
    const view = await renderUi(
      <BookmarkListCard items={itemsFor(store)} onOpenMushaf={jest.fn()} onOpenVerse={jest.fn()} store={store} />,
    );

    fireEvent.press(view.getByRole('button', { name: 'إزالة العلامة: البقرة · الآية ٢٥٥' }));

    expect(listBookmarks(store).map((bookmark) => bookmark.id)).toEqual(['bookmark-b']);
  });

  it('removes the last bookmark and leaves the list empty', async () => {
    const { store } = openUserTestStore();
    toggleBookmark(262, { db: store.db, now: () => 10, uuid: () => 'bookmark-a' });
    const view = await renderUi(
      <BookmarkListCard items={itemsFor(store)} onOpenMushaf={jest.fn()} onOpenVerse={jest.fn()} store={store} />,
    );

    fireEvent.press(view.getByTestId('bookmark-list-remove-bookmark-a'));

    expect(listBookmarks(store)).toEqual([]);
  });
});
