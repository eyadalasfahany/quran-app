import type { HighlightColor } from '@/shared/ui';

// The saved ayah's wash. It is display only: never stored as a highlight (ADR 0070).
const SAVED_WASH: HighlightColor = 'green';

/**
 * The highlights the reader draws: the stored ones, with the green wash over every saved ayah that has no colour of
 * its own (ADR 0136 amends ADR 0070 to every saved ayah). An ayah's own colour wins over the saved green (ADR 0073,
 * decision 5). The input map is never changed. When nothing changes (no saved ayah, or every saved ayah already has a
 * colour) the input map itself is returned, so the reader's memo stays stable.
 */
export function withSavedWash(
  highlights: ReadonlyMap<number, HighlightColor>,
  savedVerseIds: readonly number[],
): ReadonlyMap<number, HighlightColor> {
  let drawn: Map<number, HighlightColor> | null = null;
  for (const verseId of savedVerseIds) {
    if (highlights.has(verseId) || drawn?.has(verseId)) {
      continue;
    }
    drawn ??= new Map(highlights);
    drawn.set(verseId, SAVED_WASH);
  }
  return drawn ?? highlights;
}
