import { azkarPeriodKey } from './azkar-period';
import { completedUnitsIn, scopeKeyForCategory, type ScopeSummary } from './progress';
import type { AzkarCategoryListItem } from './model';

/** What the index arch shows (ADR 0149 §2): the session in progress, this time of day's session to start, or its check. */
export type AzkarArchState = {
  state: 'continue' | 'start' | 'done';
  title: string;
  completed: number;
  total: number;
  categoryId: string | null;
  entryKey: string | null;
};

/** The scope to continue, with its title already translated. */
export type ArchContinue = {
  title: string;
  completed: number;
  total: number;
  categoryId: string | null;
  entryKey: string | null;
};

/** The time-of-day category, with its title and its completed units this period. */
export type ArchCategory = { id: string; title: string; completed: number; total: number };

/**
 * The completed and total units of a category in its current period, the count the Azkar home shows. Completed is
 * clamped to the units the category has.
 */
export function categoryUnitProgress(
  category: Pick<AzkarCategoryListItem, 'id' | 'progressPeriod' | 'unitCount'>,
  summaries: readonly ScopeSummary[],
  now: Date,
): { completed: number; total: number } {
  const completed = completedUnitsIn(summaries, scopeKeyForCategory(category.id), azkarPeriodKey(category.progressPeriod, now));
  return { completed: Math.min(completed, category.unitCount), total: category.unitCount };
}

/**
 * The arch's choice. A scope in progress wins («متابعة»). Otherwise this time of day's category: done when it has units
 * and all of them are completed (a check, no button), else to start («ابدأ»). Null when there is no category to show.
 * A category with no units is never done.
 */
export function chooseAzkarArchState(continued: ArchContinue | null, category: ArchCategory | null): AzkarArchState | null {
  if (continued !== null) {
    const total = Math.max(continued.total, 0);
    return {
      state: 'continue',
      title: continued.title,
      completed: Math.min(Math.max(continued.completed, 0), total),
      total,
      categoryId: continued.categoryId,
      entryKey: continued.entryKey,
    };
  }
  if (category === null) {
    return null;
  }
  const total = Math.max(category.total, 0);
  const completed = Math.min(Math.max(category.completed, 0), total);
  return {
    state: total > 0 && completed >= total ? 'done' : 'start',
    title: category.title,
    completed,
    total,
    categoryId: category.id,
    entryKey: null,
  };
}
