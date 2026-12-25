import { router, type Href } from 'expo-router';
import { useMemo } from 'react';

import { openContentDb, useContentDb } from '@/core/db/content/open';
import { useLocale } from '@/core/i18n';
import { useLastReadVerseKey } from '@/features/reader/anchor/useLastReadVerseKey';
import { chapterDisplayName, getChapter } from '@/features/reader/data/chapters';
import { getVerseByKey } from '@/features/reader/data/verses';
import { useChosenMushafKey } from '@/features/reader/mushaf-svg/useChosenMushafKey';
import { StreakChip } from '@/features/rewards/components/StreakChip';
import { SkeletonGroup } from '@/shared/ui';

import { ContinueReadingCard } from './ContinueReadingCard';
import { ContinueReadingSkeleton } from './ContinueReadingSkeleton';
import { HomeRiwayahVerse } from './HomeRiwayahVerse';

/**
 * «تابع القراءة» with the last ayah read, on Home and first in «لوحتي» (frames «HomeV3», «MyQuranV3»). A skeleton holds its
 * place until the content database opens; nothing is drawn when the ayah is not found.
 */
export function ContinueReadingSection() {
  const locale = useLocale();
  const { ready } = useContentDb();
  const lastReadVerseKey = useLastReadVerseKey();
  // The chosen riwayah: the card shows its text once it is on the device (ADR 0100), and Hafs otherwise.
  const chosenMushaf = useChosenMushafKey();
  const found = useMemo(() => {
    if (!ready) {
      return undefined;
    }
    try {
      const executor = openContentDb().executor;
      const verse = getVerseByKey(executor, lastReadVerseKey);
      const chapter = verse === undefined ? undefined : getChapter(executor, verse.chapterId);
      return verse === undefined || chapter === undefined ? undefined : { chapter, verse };
    } catch {
      return undefined;
    }
  }, [lastReadVerseKey, ready]);

  if (!ready) {
    return (
      <SkeletonGroup testID="home-continue-loading">
        <ContinueReadingSkeleton testID="home-continue-reading-skeleton" />
      </SkeletonGroup>
    );
  }
  if (found === undefined) {
    return null;
  }
  const { chapter, verse } = found;
  return (
    <HomeRiwayahVerse ayah={verse.verseNumber} shown={chosenMushaf} surah={verse.chapterId}>
      {(riwayah) => (
        <ContinueReadingCard
          ayah={verse.verseNumber}
          ayahLabel={riwayah?.numberLabel}
          face={riwayah?.face}
          juz={verse.juz}
          onPress={() => router.push(`/read/${verse.verseKey}?place=1` as Href)}
          page={verse.page}
          streak={<StreakChip />}
          surahName={chapterDisplayName(chapter, locale)}
          text={riwayah === null ? verse.textUthmani : riwayah.plainText}
        />
      )}
    </HomeRiwayahVerse>
  );
}
