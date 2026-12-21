// Long-form Arabic prose reads better with air between lines than the 17/26 body style gives it.
// Shared by the tafsir passage and the word meanings, so both read at the same size and leading.
export const PASSAGE_LINE_HEIGHT_RATIO = 1.75;

/** The passage's font size and line height, from the body style and the reader's text setting. */
export function passageMetrics(bodyFontSize: number | undefined, fontScale: number): { fontSize: number; lineHeight: number } {
  const fontSize = (bodyFontSize ?? 17) * fontScale;
  return { fontSize, lineHeight: Math.round(fontSize * PASSAGE_LINE_HEIGHT_RATIO) };
}
