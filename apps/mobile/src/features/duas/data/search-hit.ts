import type { Href } from 'expo-router';

import type { MatchRange } from '@/features/azkar/data';

import { duasHref } from '../routes';
import type { DuaSearchHit } from './search';

/** What one dua hit shows and where it opens (shared by the Duas search and the app-wide search). */
export type DuaHitView = { preview: string; highlight: MatchRange | null; categoryId: string | null; href: Href };

type QuranReference = (ref: { surah: number; verseFrom: number; verseTo: number }) => string | null;

/**
 * A Quranic hit shows its surah and verses, never the verse text, and falls back to `quranFallback` (the Quran category's
 * name) when no reference label is known. A Duas v2 or HadeethEnc hit shows its text window, and opens its detail.
 */
export function duaHitView(hit: DuaSearchHit, quranReference: QuranReference, quranFallback: string): DuaHitView {
  switch (hit.kind) {
    case 'quran':
      return {
        preview: quranReference({ surah: hit.surah, verseFrom: hit.verseFrom, verseTo: hit.verseTo }) ?? quranFallback,
        highlight: null,
        categoryId: hit.categoryId,
        href: duasHref.quranDetail(hit.duaKey),
      };
    case 'hadith':
      return { preview: hit.preview, highlight: hit.highlight, categoryId: hit.categoryId, href: duasHref.hadithDetail(hit.duaKey) };
    case 'sourced':
      return { preview: hit.preview, highlight: hit.highlight, categoryId: hit.categoryId, href: duasHref.sourcedDetail(hit.duaKey) };
  }
}
