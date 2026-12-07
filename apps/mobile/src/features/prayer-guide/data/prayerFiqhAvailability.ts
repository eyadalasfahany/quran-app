import type { SqlExecutor } from '@/core/db/sql-executor';

/** True when a `prayer_fiqh` pack has at least one topic row. Missing table reads as false. */
export function hasPrayerFiqhContent(db: SqlExecutor): boolean {
  try {
    return db.get<{ one: number }>('SELECT 1 AS one FROM prayer_fiqh_topics LIMIT 1') !== undefined;
  } catch {
    return false;
  }
}