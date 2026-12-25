import { openContentDb } from '@/core/db/content/open';
import { getCategory, listCategoryUnits } from '@/features/azkar/data/content-repository';
import { SESSION_UNIT_KEY } from '@/features/azkar/data/progress';

import { METRIC_PREFIXES, metricId } from '../data/metrics';
import { addActivityUpTo } from '../data/activity-repository';
import { deferActivity, reportActivity } from './buffer';
import { reportMuhasabaSession, reportMuhasabaUnits } from '@/features/muhasaba/data/recording';

const CATEGORY_SCOPE_PREFIX = 'category:';

/** The after-prayer Azkar are said after each of the five prayers; every other session is said once a day. */
const AFTER_PRAYER = 'after_prayer';
const PRAYERS_PER_DAY = 5;

/** How many times a session can count in one day, so resetting it and finishing it again adds nothing. */
export function sessionDailyLimit(categoryId: string): number {
  return categoryId === AFTER_PRAYER ? PRAYERS_PER_DAY : 1;
}

export type AzkarCategoryFacts = { kind: string; unitKeys: string[] };

/** A category's kind and reader unit keys. Injected for tests; the default reads content.db. */
export type AzkarLookup = (categoryId: string) => AzkarCategoryFacts | undefined;

const contentLookup: AzkarLookup = (categoryId) => {
  const db = openContentDb().executor;
  const category = getCategory(db, categoryId);
  if (category === undefined) {
    return undefined;
  }
  return {
    kind: category.kind,
    unitKeys: listCategoryUnits(db, categoryId, 'ar').map((unit) => unit.unitKey),
  };
};

/** One accepted tap on a counted unit (one with a sourced count). */
export function reportDhikrTap(unitKey: string, requiredCount: number | null): void {
  if (requiredCount === null) {
    return;
  }
  reportActivity(metricId(METRIC_PREFIXES.dhikr, unitKey));
}

/**
 * A session category becomes complete: its last unit completes, or «إتمام» marks it. `before` and `after` are the
 * completed keys (the session marker included) before and after the change. Counted once per period: a session that was
 * already complete, by its units or by the marker, counts nothing more.
 */
export function reportAzkarCompletion(
  input: { scopeKey: string; before: ReadonlySet<string>; after: ReadonlySet<string> },
  lookup: AzkarLookup = contentLookup,
): void {
  // The everyday duas count for «محاسبة اليوم» wherever they are read: a topic, a session or a single entry.
  reportMuhasabaUnits([...input.after].filter((key) => key !== SESSION_UNIT_KEY && !input.before.has(key)));
  if (!input.scopeKey.startsWith(CATEGORY_SCOPE_PREFIX)) {
    return;
  }
  const categoryId = input.scopeKey.slice(CATEGORY_SCOPE_PREFIX.length);
  try {
    const facts = lookup(categoryId);
    if (facts === undefined || facts.kind !== 'session') {
      return;
    }
    const wasComplete = isSessionComplete(input.before, facts.unitKeys);
    const isComplete = isSessionComplete(input.after, facts.unitKeys);
    if (!wasComplete && isComplete) {
      const metric = metricId(METRIC_PREFIXES.azkarSession, categoryId);
      deferActivity((store) => addActivityUpTo(metric, sessionDailyLimit(categoryId), store));
      reportMuhasabaSession(categoryId);
    }
  } catch (error) {
    console.warn('Azkar session was not counted.', error);
  }
}

function isSessionComplete(completed: ReadonlySet<string>, unitKeys: readonly string[]): boolean {
  if (completed.has(SESSION_UNIT_KEY)) {
    return true;
  }
  return unitKeys.length > 0 && unitKeys.every((key) => completed.has(key));
}
