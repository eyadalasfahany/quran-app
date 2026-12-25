import { useCallback } from 'react';

import { reportAzkarCompletion } from '@/features/rewards/recording/azkar';

import type { CategoryCard } from './category-cards';
import { SESSION_UNIT_KEY } from './progress';
import { completeUnits, markSessionComplete, resetScope, uncompleteUnits } from './progress-repository';

type CategoryUnit = { unitKey: string; requiredCount: number | null };

/**
 * Marks every unit of a category (and its session marker) done for `period`, writing progress and reporting the
 * completion the way the reader does. A unit already done keeps its time. Shared by the category page and Home's goals.
 */
export function markCategoryAll({
  scopeKey,
  period,
  units,
  completed,
}: {
  scopeKey: string;
  period: string;
  units: readonly CategoryUnit[];
  completed: ReadonlySet<string>;
}): void {
  const keys = units.map((unit) => unit.unitKey);
  completeUnits(scopeKey, period, units.map((unit) => ({ unitKey: unit.unitKey, requiredCount: unit.requiredCount })));
  markSessionComplete(scopeKey, period);
  reportAzkarCompletion({ scopeKey, before: completed, after: new Set([...completed, ...keys, SESSION_UNIT_KEY]) });
}

/**
 * Marking a category's Azkar done by hand, for the Azkar read outside the app. Each change writes progress and reports a
 * completion the way the reader does. It never reports a counted tap: no tap was counted.
 */
export function useCategoryCompletion({
  scopeKey,
  period,
  units,
  completed,
}: {
  scopeKey: string;
  period: string;
  units: readonly CategoryUnit[];
  completed: ReadonlySet<string>;
}) {
  const allDone = units.length > 0 && units.every((unit) => completed.has(unit.unitKey));

  // A card holds one or more units. Marking it done completes them all; marking it not done clears them and the marker.
  const toggleCard = useCallback(
    (card: Pick<CategoryCard, 'units' | 'done'>) => {
      const keys = card.units.map((unit) => unit.unitKey);
      if (card.done) {
        uncompleteUnits(scopeKey, period, keys);
        return;
      }
      completeUnits(scopeKey, period, card.units);
      reportAzkarCompletion({ scopeKey, before: completed, after: new Set([...completed, ...keys]) });
    },
    [completed, period, scopeKey],
  );

  const markAll = useCallback(() => {
    markCategoryAll({ completed, period, scopeKey, units });
  }, [completed, period, scopeKey, units]);

  const clearAll = useCallback(() => {
    resetScope(scopeKey, period);
  }, [period, scopeKey]);

  return { allDone, toggleCard, markAll, clearAll };
}
