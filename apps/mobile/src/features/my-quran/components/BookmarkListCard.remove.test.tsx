import { act, fireEvent, screen } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';
import { deleteBookmark } from '@/features/library/data';

import { BookmarkListCard } from './BookmarkListCard';

jest.mock('@/features/library/data', () => ({
  deleteBookmark: jest.fn(),
}));

const verse = (verseNumber: number, verseKey: string) =>
  ({ id: verseNumber, verseKey, verseNumber, chapterId: 2, juz: 1, page: 2 }) as never;

const items = [
  { row: { id: 'bookmark-a', verseId: 262, kind: 'verse', page: null, clientUpdatedAt: 20 }, verse: verse(255, '2:255'), chapter: undefined },
] as never;

describe('BookmarkListCard removal', () => {
  it('removes with the trash control and reports the removed row for the undo bar', async () => {
    const onRemoved = jest.fn();
    await renderUi(
      <BookmarkListCard items={items} onOpenMushaf={() => undefined} onOpenVerse={() => undefined} onRemoved={onRemoved} />,
    );

    await act(async () => {
      fireEvent.press(screen.getByRole('button', { name: 'إزالة العلامة: 2:255 · الآية ٢٥٥' }));
    });

    expect(deleteBookmark).toHaveBeenCalledWith('bookmark-a', undefined);
    expect(onRemoved).toHaveBeenCalledWith({ id: 'bookmark-a', reference: '2:255 · الآية ٢٥٥' });
  });

  it('does not report a removal when the delete fails', async () => {
    jest.mocked(deleteBookmark).mockImplementationOnce(() => {
      throw new Error('closed');
    });
    const onRemoved = jest.fn();
    await renderUi(
      <BookmarkListCard items={items} onOpenMushaf={() => undefined} onOpenVerse={() => undefined} onRemoved={onRemoved} />,
    );

    await act(async () => {
      fireEvent.press(screen.getByRole('button', { name: 'إزالة العلامة: 2:255 · الآية ٢٥٥' }));
    });
    expect(onRemoved).not.toHaveBeenCalled();
  });
});
