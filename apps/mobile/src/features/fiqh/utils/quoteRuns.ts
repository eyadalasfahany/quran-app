// Runs of a shown quote (ADR 0110, ADR 0113): the text cut at every focus and link boundary.
import type { FiqhFocusRange } from './quoteFocus';
import type { TextLink } from './quoteLinks';

/**
 * A slice of the shown text, as UTF-16 offsets (end exclusive). `inFocus` is true only when a focus is given and the
 * slice lies inside it. `link` is the link the slice belongs to, or null. A link that crosses the focus edge gives two
 * runs with the same link.
 */
export type QuoteRun = { start: number; end: number; inFocus: boolean; link: TextLink | null };

/**
 * Cuts `text` at the focus edges and at every link edge. The runs cover `text` exactly, in order, and no run is empty.
 * `links` must not overlap (`textLinks` guarantees it); `focus` is already a valid range inside `text` or null.
 */
export function quoteRuns(text: string, focus: FiqhFocusRange | null, links: readonly TextLink[]): QuoteRun[] {
  if (text.length === 0) {
    return [];
  }
  const cuts = new Set<number>([0, text.length]);
  if (focus !== null) {
    cuts.add(clamp(focus.start, text.length));
    cuts.add(clamp(focus.end, text.length));
  }
  for (const link of links) {
    cuts.add(clamp(link.start, text.length));
    cuts.add(clamp(link.end, text.length));
  }
  const edges = [...cuts].sort((a, b) => a - b);

  const runs: QuoteRun[] = [];
  edges.forEach((start, index) => {
    const end = edges[index + 1];
    if (end === undefined) {
      return;
    }
    runs.push({
      start,
      end,
      inFocus: focus !== null && start >= focus.start && end <= focus.end,
      link: links.find((link) => link.start <= start && end <= link.end) ?? null,
    });
  });
  return runs;
}

function clamp(value: number, max: number): number {
  return Math.min(Math.max(value, 0), max);
}
