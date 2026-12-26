import type { GuideEntryKind, GuideIndex, IndexedGuideEntry } from './guideIndex';
import { mainMatch, findWords, originalRange } from './wordMatch';
import { wordSnippet, type WordSnippet } from './snippet';

export type GuideSearchHit = {
  kind: GuideEntryKind;
  title: string;
  subtitle: string;
  href: string;
  /** The title (a title match) or a window of the text around the first match, with the highlight in it. */
  snippet: WordSnippet;
  /** Whether the match is in the title. */
  inTitle: boolean;
};

/**
 * The guide entries that match every query word (ADR 0159 §3). A word matches when it starts with one of its word forms;
 * a word may be found in the title or in the text. Title matches come first, then text matches, each in guide order. A
 * text hit's snippet is cut from the original text, around its first match.
 */
export function searchGuides(index: GuideIndex, tokens: readonly string[], limit: number): GuideSearchHit[] {
  if (tokens.length === 0 || limit <= 0) {
    return [];
  }

  const titleHits: GuideSearchHit[] = [];
  const textHits: GuideSearchHit[] = [];
  for (const entry of index.entries) {
    const inTitle = findWords(entry.titleForm, tokens);
    if (inTitle.every((range) => range !== null)) {
      const first = mainMatch(inTitle, tokens);
      titleHits.push({ ...base(entry, true), snippet: { text: entry.title, highlight: first === null ? null : originalRange(entry.titleForm, first) } });
      continue;
    }

    const inText = findWords(entry.textForm, tokens);
    const covered = tokens.every((_, position) => inTitle[position] !== null || inText[position] !== null);
    if (covered && entry.text.length > 0) {
      const first = mainMatch(inText, tokens);
      textHits.push({ ...base(entry, false), snippet: wordSnippet(entry.text, first === null ? null : originalRange(entry.textForm, first)) });
    }
  }

  // A long chapter is indexed in pieces: it is one place, so it gets one row, its best.
  const places = new Set<string>();
  const hits: GuideSearchHit[] = [];
  for (const hit of [...titleHits, ...textHits]) {
    if (hits.length >= limit) {
      break;
    }
    const place = hit.kind === 'topicBook' ? `topic ${hit.href}` : hit.href;
    if (!places.has(place)) {
      places.add(place);
      hits.push(hit);
    }
  }
  return hits;
}

function base(entry: IndexedGuideEntry, inTitle: boolean) {
  return { kind: entry.kind, title: entry.title, subtitle: entry.subtitle, href: entry.href, inTitle };
}
