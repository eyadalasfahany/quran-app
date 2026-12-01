import type { AzkarSegment } from '@/features/azkar/data/model';
import { DhikrText, dhikrBlocks } from '@/features/azkar/components/DhikrText';
import { quranSegmentKey } from '@/features/azkar/data/quran-segments';

import { DuaHadithBody } from './DuaHadithBody';

/**
 * The Arabic dua block of a sourced item (screens/, #DuaSourcedDetail). An item with segments renders them through
 * `DhikrText` (text blocks as stored, Quran blocks from content.db). An item without segments renders `textAr` as one
 * block. Returns nothing when neither would show anything, so a Quran-only item with no resolved verses stays empty.
 */
export function DuaSourcedBody({
  segments,
  textAr,
  quranVerses,
  fontScale = 1,
  testID = 'dua-sourced-body',
}: {
  segments: readonly AzkarSegment[];
  textAr: string;
  quranVerses: ReadonlyMap<string, readonly string[]>;
  fontScale?: number;
  testID?: string;
}) {
  if (segments.length === 0) {
    return textAr.trim().length === 0 ? null : <DuaHadithBody fontScale={fontScale} testID={testID} text={textAr} />;
  }

  const shows = dhikrBlocks(segments).some(
    (block) => block.kind === 'text' || (quranVerses.get(quranSegmentKey(block.segment)) ?? []).length > 0,
  );
  if (!shows) {
    return null;
  }

  return <DhikrText fontScale={fontScale} quranVerses={quranVerses} segments={segments} testID={testID} />;
}
