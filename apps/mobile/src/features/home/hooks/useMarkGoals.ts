import { useTranslation } from 'react-i18next';

import { useLocale } from '@/core/i18n';
import { getCategory, listCategoryUnits } from '@/features/azkar/data/content-repository';
import { azkarPeriodKey } from '@/features/azkar/data/azkar-period';
import { scopeKeyForCategory } from '@/features/azkar/data/progress';
import { getProgressRows } from '@/features/azkar/data/progress-repository';
import { markCategoryAll } from '@/features/azkar/data/use-category-completion';
import { completedUnitKeys } from '@/features/azkar/reader-model';
import { toLocalDateString } from '@/features/khatma/data';
import { leadingKhatma } from '@/features/khatma/khatma-views';
import { markWird, openWirdExecutor, resolveTodayWird, wirdPlaces } from '@/features/khatma/mark-today';
import { useKhatmaViews } from '@/features/khatma/hooks/useKhatmaViews';
import { readMisbahaGoalDone, setMisbahaGoalDone } from '@/features/sibha/data/store';

const SESSION_PREFIX = 'session:';

/** The wird the Home confirm names: where it runs, and whether recording it completes the khatma. */
export type HomeWirdPreview = { from: string; to: string; completesPlan: boolean };

/**
 * Marks Home's goals done by hand, for what the person did outside the app (ADR 0156 item 8). Each goal reads its own
 * state when it is marked, so a press uses the current day and progress, never the ones drawn. A goal that cannot be
 * marked (no wird, no content, already done) is skipped; the others still go through.
 */
export function useMarkGoals() {
  const { t } = useTranslation();
  const locale = useLocale();
  const views = useKhatmaViews();

  /** The leading khatma's wird for today, named for the confirm. Null when there is nothing to record. */
  const previewWird = (): HomeWirdPreview | null => {
    const executor = openWirdExecutor();
    const lead = leadingKhatma(views);
    if (executor === null || lead === null) {
      return null;
    }
    const wird = resolveTodayWird(executor, lead, toLocalDateString(new Date()));
    if (wird === null) {
      return null;
    }
    return { ...wirdPlaces(executor, wird, t, locale), completesPlan: wird.completesPlan };
  };

  const markSession = (categoryId: string) => {
    const executor = openWirdExecutor();
    if (executor === null) {
      return;
    }
    const category = getCategory(executor, categoryId);
    if (category === undefined) {
      return;
    }
    const now = new Date();
    const period = azkarPeriodKey(category.progressPeriod, now);
    const scopeKey = scopeKeyForCategory(categoryId);
    const units = listCategoryUnits(executor, categoryId, locale);
    const completed = completedUnitKeys(getProgressRows(scopeKey, period));
    if (units.length === 0 || units.every((unit) => completed.has(unit.unitKey))) {
      return;
    }
    markCategoryAll({ completed, period, scopeKey, units });
  };

  const markWirdGoal = () => {
    const executor = openWirdExecutor();
    const lead = leadingKhatma(views);
    if (executor === null || lead === null) {
      return;
    }
    const wird = resolveTodayWird(executor, lead, toLocalDateString(new Date()));
    if (wird !== null) {
      markWird(lead, wird);
    }
  };

  const markMisbaha = () => {
    const now = new Date();
    if (!readMisbahaGoalDone(now)) {
      setMisbahaGoalDone(true, now);
    }
  };

  /** Marks one goal by its row key (`wird`, `misbaha` or `session:<id>`). */
  const markGoal = (key: string) => {
    if (key === 'wird') {
      markWirdGoal();
    } else if (key === 'misbaha') {
      markMisbaha();
    } else if (key.startsWith(SESSION_PREFIX)) {
      markSession(key.slice(SESSION_PREFIX.length));
    }
  };

  /** Marks each goal in turn. One that fails does not stop the rest. */
  const markAll = (keys: readonly string[]) => {
    for (const key of keys) {
      try {
        markGoal(key);
      } catch {
        // Left open: the others are still marked, and the row shows what did not take.
      }
    }
  };

  return { markAll, markGoal, previewWird };
}
