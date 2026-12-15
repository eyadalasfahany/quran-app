import { fireEvent } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';
import { toggleBookmark, useBookmarks } from '@/features/library/data';
import type { VerseRecord } from '@/features/reader/data/verses';

import { HomeAyahOfTheDay } from './HomeAyahOfTheDay';

jest.mock('@/features/library/data', () => ({
  toggleBookmark: jest.fn(),
  useBookmarks: jest.fn(),
}));

// A placeholder verse: the card must render its text as given.
const verse = {
  chapterId: 13,
  id: 2_000,
  textUthmani: 'نص تجريبي ٢ — ليس قرآنًا',
  verseKey: '13:28',
  verseNumber: 28,
} as VerseRecord;

function bookmarksWith(rows: { kind: string; verseId: number | null }[]) {
  return { data: rows, isLoading: false } as unknown as ReturnType<typeof useBookmarks>;
}

describe('HomeAyahOfTheDay', () => {
  beforeEach(() => {
    jest.mocked(useBookmarks).mockReturnValue(bookmarksWith([]));
    jest.mocked(toggleBookmark).mockClear();
  });

  it('shows the card with the verse text', async () => {
    const view = await renderUi(<HomeAyahOfTheDay onOpen={() => undefined} surahName="الرعد" verse={verse} />);

    expect(view.getByLabelText(verse.textUthmani)).toBeOnTheScreen();
    expect(view.getByText('الرعد · ٢٨')).toBeOnTheScreen();
  });

  it('shows the save button as off when the verse is not bookmarked', async () => {
    const view = await renderUi(<HomeAyahOfTheDay onOpen={() => undefined} surahName="الرعد" verse={verse} />);

    expect(view.getByRole('button', { name: 'حفظ الآية' })).not.toBeSelected();
  });

  it('shows the save button as on when the verse is bookmarked', async () => {
    jest.mocked(useBookmarks).mockReturnValue(bookmarksWith([{ kind: 'verse', verseId: 2_000 }]));
    const view = await renderUi(<HomeAyahOfTheDay onOpen={() => undefined} surahName="الرعد" verse={verse} />);

    expect(view.getByRole('button', { name: 'حفظ الآية' })).toBeSelected();
  });

  it('ignores a bookmark on another verse or of another kind', async () => {
    jest.mocked(useBookmarks).mockReturnValue(bookmarksWith([{ kind: 'page', verseId: 2_000 }, { kind: 'verse', verseId: 5 }]));
    const view = await renderUi(<HomeAyahOfTheDay onOpen={() => undefined} surahName="الرعد" verse={verse} />);

    expect(view.getByRole('button', { name: 'حفظ الآية' })).not.toBeSelected();
  });

  it('toggles the bookmark for the verse when save is pressed', async () => {
    const view = await renderUi(<HomeAyahOfTheDay onOpen={() => undefined} surahName="الرعد" verse={verse} />);

    await fireEvent.press(view.getByRole('button', { name: 'حفظ الآية' }));
    expect(toggleBookmark).toHaveBeenCalledWith(2_000);
  });

  it('opens the mushaf from the open button', async () => {
    const onOpen = jest.fn();
    const view = await renderUi(<HomeAyahOfTheDay onOpen={onOpen} surahName="الرعد" verse={verse} />);

    await fireEvent.press(view.getByRole('button', { name: 'افتح في المصحف' }));
    expect(onOpen).toHaveBeenCalledTimes(1);
  });
});
