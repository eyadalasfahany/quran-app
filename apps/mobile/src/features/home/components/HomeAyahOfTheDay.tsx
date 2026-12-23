import { toggleBookmark, useBookmarks } from '@/features/library/data';
import type { VerseRecord } from '@/features/reader/data/verses';

import { AyahOfTheDayCard } from './AyahOfTheDayCard';

/**
 * Home's ayah-of-the-day card with its live bookmark state (ADR 0116). It mounts only once the verse is found, so the
 * user database is read only with the card on screen.
 */
export function HomeAyahOfTheDay({ verse, surahName, onOpen }: { verse: VerseRecord; surahName: string; onOpen: () => void }) {
  const bookmarks = useBookmarks();
  const saved = bookmarks.data.some((bookmark) => bookmark.kind === 'verse' && bookmark.verseId === verse.id);

  return (
    <AyahOfTheDayCard
      ayahNumber={verse.verseNumber}
      onOpen={onOpen}
      onSave={() => toggleBookmark(verse.id)}
      saved={saved}
      surahName={surahName}
      text={verse.textUthmani}
      verseKey={verse.verseKey}
    />
  );
}
