export const MAX_SHARE_AYAT = 10;

export type AyahRange = { start: number; end: number };
export type RangeLimit = 'count' | 'fit' | null;

export function initialRange(verseNumber: number): AyahRange {
  return { start: verseNumber, end: verseNumber };
}

/** Largest allowed end: start + 9, the surah's last ayah, and the fit limit (null = none), never below start. */
export function maxEnd(start: number, versesCount: number, fitMaxEnd: number | null): number {
  let limit = Math.min(start + MAX_SHARE_AYAT - 1, versesCount);
  if (fitMaxEnd !== null) {
    limit = Math.min(limit, fitMaxEnd);
  }
  return Math.max(start, limit);
}

/** Moves start by delta (−1 or 1) within 1…versesCount. End is pushed up to start, and pulled down to start + 9. */
export function stepStart(range: AyahRange, delta: -1 | 1, versesCount: number): AyahRange {
  const start = Math.min(Math.max(range.start + delta, 1), versesCount);
  const end = Math.min(Math.max(range.end, start), start + MAX_SHARE_AYAT - 1);
  return { start, end };
}

/** Moves end by delta within start…maxEnd(start, versesCount, fitMaxEnd). */
export function stepEnd(range: AyahRange, delta: -1 | 1, versesCount: number, fitMaxEnd: number | null): AyahRange {
  const limit = maxEnd(range.start, versesCount, fitMaxEnd);
  const end = Math.min(Math.max(range.end + delta, range.start), limit);
  return { start: range.start, end };
}

export function canStep(
  range: AyahRange,
  versesCount: number,
  fitMaxEnd: number | null,
): { startDown: boolean; startUp: boolean; endDown: boolean; endUp: boolean } {
  return {
    startDown: range.start > 1,
    startUp: range.start < versesCount,
    endDown: range.end > range.start,
    endUp: range.end < maxEnd(range.start, versesCount, fitMaxEnd),
  };
}

/** Why end can't grow: 'count' at 10 ayat, 'fit' at the fit limit, null when it can grow or is the surah's last ayah. */
export function endLimit(range: AyahRange, versesCount: number, fitMaxEnd: number | null): RangeLimit {
  if (range.end >= versesCount) {
    return null;
  }
  if (range.end - range.start + 1 >= MAX_SHARE_AYAT) {
    return 'count';
  }
  if (fitMaxEnd !== null && range.end >= fitMaxEnd) {
    return 'fit';
  }
  return null;
}
