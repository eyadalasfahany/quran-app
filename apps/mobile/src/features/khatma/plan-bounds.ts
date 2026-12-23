import type { SqlExecutor } from '@/core/db/sql-executor';
import { getVerseRange } from '@/features/reader/data/verses';

import { pagesInRange } from './data/plan';

export type PlanBounds = { startPage: number; endPage: number; pagesTotal: number };

/** Mushaf page span for a plan's range, from its start verse to its end verse (content.db). */
export function resolvePlanBounds(
  executor: SqlExecutor,
  startVerseId: number,
  endVerseId: number,
): PlanBounds | null {
  const start = getVerseRange(executor, startVerseId, startVerseId)[0];
  const end = getVerseRange(executor, endVerseId, endVerseId)[0];
  if (start === undefined || end === undefined) {
    return null;
  }
  return {
    startPage: start.page,
    endPage: end.page,
    pagesTotal: pagesInRange(start.page, end.page),
  };
}
