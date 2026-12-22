import type { SqlExecutor } from '@/core/db/sql-executor';

/**
 * A key for the installed content: the id and version of every resource. The content facts (chapters, juz, dhikr units,
 * Seerah eras) are read again only when it changes. Returns '' when the table cannot be read.
 */
export function contentVersionKey(contentDb: SqlExecutor): string {
  try {
    return contentDb
      .all<{ id: string; version: number }>('SELECT resource_id AS id, version FROM installed_resources ORDER BY resource_id')
      .map((row) => `${row.id}:${row.version}`)
      .join('|');
  } catch {
    return '';
  }
}
