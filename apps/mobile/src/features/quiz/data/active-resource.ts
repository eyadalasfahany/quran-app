import type { SqlExecutor } from '@/core/db/sql-executor';

const NO_QUIZ_RESOURCE_ID = -1;

/** The installed quiz pack's resource id (the first one), or -1 when none is installed. Like `activeNamesResourceId`. */
export function activeQuizResourceId(db: SqlExecutor): number {
  const row = db.get<{ resourceId: number }>(
    `SELECT resource_id AS resourceId FROM installed_resources
     WHERE "group" = 'quiz'
     ORDER BY resource_id ASC
     LIMIT 1`,
  );
  return row?.resourceId ?? NO_QUIZ_RESOURCE_ID;
}
