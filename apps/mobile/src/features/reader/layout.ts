export const READING_COLUMN_MAX = 720;

/** Mushaf page width cap (spec §4, ADR 0090 decision 8: 600, the printed page's largest width). */
export const MUSHAF_PAGE_MAX = 600;

export function readingColumnWidth(windowWidth: number): number {
  return Math.min(Math.max(0, windowWidth), READING_COLUMN_MAX);
}
