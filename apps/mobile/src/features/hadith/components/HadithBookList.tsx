import { ArchTileGrid } from '@/shared/ui';
import type { ViewMode } from '@/core/storage/view-mode';

import type { HadithBook } from '../types';

import { BookRow } from './BookRow';

/** The books of a multi-book collection as arch tiles in the grid, or rows in the list (ArchTileGrid sets the columns). */
export function HadithBookList({
  books,
  mode,
  onOpen,
  testID = 'hadith-book-list',
}: {
  books: HadithBook[];
  mode: ViewMode;
  onOpen: (book: HadithBook) => void;
  testID?: string;
}) {
  return (
    <ArchTileGrid
      items={books}
      keyOf={(book) => `${book.id}`}
      mode={mode}
      renderItem={(book) => <BookRow book={book} mode={mode} onPress={() => onOpen(book)} testID={`${testID}-item-${book.id}`} />}
      testID={testID}
    />
  );
}
