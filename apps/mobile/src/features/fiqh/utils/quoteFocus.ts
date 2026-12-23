// Focus highlight (ADR 0110, decision 1): the API counts offsets in Unicode code points, the app slices JS strings.

export type FiqhFocusRange = { start: number; end: number };

/**
 * Converts a focus range from code-point offsets into `quote` (end exclusive) to UTF-16 offsets into the shown text,
 * which starts with `prefixLength` extra characters (the «, so the prefix is 1). A missing focus, or one that is not a
 * valid range inside the quote (non-integers, start below 0, start not before end, end past the quote), gives null:
 * the quote is then drawn in normal ink.
 */
export function focusRangeInText(
  quote: string,
  focus: FiqhFocusRange | null | undefined,
  prefixLength: number,
): FiqhFocusRange | null {
  if (focus === null || focus === undefined) {
    return null;
  }
  const { start, end } = focus;
  const codePoints = Array.from(quote);
  const valid =
    Number.isInteger(start) &&
    Number.isInteger(end) &&
    start >= 0 &&
    start < end &&
    end <= codePoints.length;
  if (!valid) {
    return null;
  }
  const utf16Start = codePoints.slice(0, start).join('').length;
  const utf16End = codePoints.slice(0, end).join('').length;
  return { start: utf16Start + prefixLength, end: utf16End + prefixLength };
}
