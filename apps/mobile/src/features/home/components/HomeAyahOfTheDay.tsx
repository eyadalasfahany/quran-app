import { toggleBookmark, useBookmarks } from '@/features/library/data';
import type { VerseRecord } from '@/features/reader/data/verses';
import type { ShownRiwayahVerse } from '@/features/reader/riwayah-verse';

import { AyahOfTheDayCard } from './AyahOfTheDayCard';

/**
 * Home's ayah-of-the-day card with its live bookmark state (ADR 0116). It mounts only once the verse is found, so the
 * user database is read only with the card on screen.
 */
export function HomeAyahOfTheDay({
  verse,
  surahName,
  onOpen,
  riwayah = null,
}: {
  verse: VerseRecord;
  surahName: string;
  onOpen: () => void;
  /** The chosen riwayah's version of the verse (ADR 0100), or null to show the Hafs ayah. */
  riwayah?: ShownRiwayahVerse | null;
}) {
  const bookmarks = useBookmarks();
  const saved = bookmarks.data.some((bookmark) => bookmark.kind === 'verse' && bookmark.verseId === verse.id);

  return (
    <AyahOfTheDayCard
      ayahLabel={riwayah?.numberLabel}
      ayahNumber={verse.verseNumber}
      face={riwayah?.face}
      onOpen={onOpen}
      onSave={() => toggleBookmark(verse.id)}
      saved={saved}
      surahName={surahName}
      text={riwayah === null ? verse.textUthmani : riwayah.plainText}
      verseKey={verse.verseKey}
    />
  );
}
