import type { SqlExecutor } from '@/core/db/sql-executor';
import { getVersesByPage, getVerseRange, type VerseRecord } from '@/features/reader/data/verses';

import type { KhatmaLog } from './data/model';

export type WirdRange = { ayahCount: number; from: VerseRecord; to: VerseRecord };

/**
 * Today's ayah range: starts after the ayahs of earlier logs (today's log is ignored, so the range stays fixed
 * all day like the target) and ends on the last ayah of the page that the target reaches, never past the plan's
 * end verse (ADR 0130).
 * Verse ids are contiguous 1..6236, so the count is the id difference.
 */
export function resolveWirdRange(
  executor: SqlExecutor,
  input: {
    startVerseId: number;
    startPage: number;
    endVerseId: number;
    endPage: number;
    logs: readonly Pick<KhatmaLog, 'date' | 'pagesRead' | 'lastVerseId'>[];
    today: string;
    todayTarget: number;
  },
): WirdRange | null {
  const earlier = input.logs.filter((log) => log.date !== input.today);
  const pagesBefore = earlier.reduce((sum, log) => sum + log.pagesRead, 0);
  const furthestVerseId = earlier.reduce((max, log) => Math.max(max, log.lastVerseId), 0);
  const fromId = earlier.length === 0 ? input.startVerseId : furthestVerseId + 1;
  const targetPage = Math.min(input.endPage, input.startPage + pagesBefore + input.todayTarget - 1);

  const pageVerses = getVersesByPage(executor, targetPage).filter((verse) => verse.id <= input.endVerseId);
  const to = pageVerses[pageVerses.length - 1];
  const from = getVerseRange(executor, fromId, fromId)[0];
  if (from === undefined || to === undefined || from.id > to.id) {
    return null;
  }

  return { ayahCount: to.id - from.id + 1, from, to };
}
