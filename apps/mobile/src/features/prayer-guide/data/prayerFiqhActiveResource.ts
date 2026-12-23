import type { SqlExecutor } from '@/core/db/sql-executor';

const NO_PRAYER_FIQH_RESOURCE_ID = -1;

export function activePrayerFiqhResourceId(db: SqlExecutor): number {
  const row = db.get<{ resourceId: number }>(
    `SELECT resource_id AS resourceId FROM installed_resources
     WHERE "group" = 'prayer_fiqh'
     ORDER BY resource_id ASC
     LIMIT 1`,
  );
  return row?.resourceId ?? NO_PRAYER_FIQH_RESOURCE_ID;
}