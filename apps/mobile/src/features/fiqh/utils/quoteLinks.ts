// Quote links (ADR 0113): the API counts offsets in Unicode code points into `quote`; the app slices JS strings.
import type { FiqhQuoteLink } from '../api/fiqh-api';

/**
 * A link inside the shown text: UTF-16 offsets into the shown text (end exclusive), the API payload it came from, and
 * the label the reader hears and sees. Only links that could be validated and labelled are kept.
 */
export type TextLink = { start: number; end: number; link: FiqhQuoteLink; label: string };

/**
 * Converts the links of `quote` to UTF-16 ranges in the shown text, which starts with `prefixLength` extra characters
 * (the «, so the prefix is 1). Never throws. A link is dropped when:
 * - its kind is not `ayah` or `hadith`, or its fields for that kind are missing;
 * - its offsets are not integers with 0 <= start < end <= the quote's code point count;
 * - it overlaps an earlier link (links are taken in start order; the later one is dropped);
 * - `labelFor` returns null (an unknown collection or surah: no link is shown and none is tappable).
 * The result is sorted by start and never overlaps. A missing or non-array `links` gives [].
 */
export function textLinks(
  quote: string,
  links: readonly FiqhQuoteLink[] | null | undefined,
  prefixLength: number,
  labelFor: (link: FiqhQuoteLink) => string | null,
): TextLink[] {
  if (!Array.isArray(links) || links.length === 0) {
    return [];
  }
  // utf16At[i] is the UTF-16 index of code point i; the last entry is the quote's full UTF-16 length.
  const utf16At = [0];
  for (const codePoint of quote) {
    utf16At.push((utf16At[utf16At.length - 1] ?? 0) + codePoint.length);
  }
  const codePointCount = utf16At.length - 1;
  const utf16Index = (codePointIndex: number) => utf16At[codePointIndex] ?? 0;

  const ordered = links
    .filter((link): link is FiqhQuoteLink => isValidShape(link, codePointCount))
    .sort((a, b) => a.start - b.start);

  const result: TextLink[] = [];
  let keptEnd = 0;
  for (const link of ordered) {
    if (link.start < keptEnd) {
      continue;
    }
    const label = labelFor(link);
    if (label === null) {
      continue;
    }
    result.push({
      start: utf16Index(link.start) + prefixLength,
      end: utf16Index(link.end) + prefixLength,
      link,
      label,
    });
    keptEnd = link.end;
  }
  return result;
}

function isValidShape(link: unknown, codePointCount: number): link is FiqhQuoteLink {
  if (typeof link !== 'object' || link === null) {
    return false;
  }
  const { kind, start, end, verse_key, collection, hadith_number } = link as Partial<FiqhQuoteLink>;
  const rangeOk =
    typeof start === 'number' &&
    typeof end === 'number' &&
    Number.isInteger(start) &&
    Number.isInteger(end) &&
    start >= 0 &&
    start < end &&
    end <= codePointCount;
  if (!rangeOk) {
    return false;
  }
  if (kind === 'ayah') {
    return typeof verse_key === 'string' && verse_key !== '';
  }
  if (kind === 'hadith') {
    return typeof collection === 'string' && collection !== '' && typeof hadith_number === 'string' && hadith_number !== '';
  }
  return false;
}
