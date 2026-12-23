import { useMemo } from 'react';

import { openContentDb } from '@/core/db/content/open';
import type { SqlExecutor } from '@/core/db/sql-executor';
import { useCatalogVersion } from '@/core/sync/catalog-version';

/**
 * Reads prayer fiqh content from content.db. Re-reads when the catalogue version changes and when `deps` change.
 */
export function usePrayerFiqhContent<T>(fallback: T, read: (db: SqlExecutor) => T, deps: readonly unknown[]): T {
  'use no memo';
  const revision = useCatalogVersion((state) => state.version);
  const argsKey = JSON.stringify(deps);

  return useMemo(() => {
    try {
      const { executor } = openContentDb();
      return read(executor);
    } catch {
      return fallback;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [revision, argsKey]);
}