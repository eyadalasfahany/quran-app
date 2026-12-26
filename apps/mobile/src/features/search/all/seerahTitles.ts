import type { SqlExecutor } from '@/core/db/sql-executor';
import { listSeerahEvents } from '@/features/seerah/data';

import { normalizeWithMap, type NormalizedText } from './normalizedText';

export type SeerahTitle = { id: string; title: string; form: NormalizedText };

let titles: SeerahTitle[] | null = null;

/**
 * The Seerah event titles in their search form (ADR 0159 §2). Read and normalised once per app run; the section text is not
 * searched. Empty when the Seerah content is not installed.
 */
export function seerahTitleIndex(db: SqlExecutor): SeerahTitle[] {
  titles ??= listSeerahEvents(db).map((event) => ({
    id: event.id,
    title: event.titleAr,
    form: normalizeWithMap(event.titleAr),
  }));
  return titles;
}

/** Forgets the titles (tests, and a content change).*/
export function resetSeerahTitles(): void {
  titles = null;
}
