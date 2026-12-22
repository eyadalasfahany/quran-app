import { useEffect, useState } from 'react';

import { openUserDb } from '@/core/db/user/open';
import type { Period } from '../stats/period';
import { buildStatistics, type Statistics } from '../stats/statistics';
import { readingDaysInLast } from '../stats/recent-days';

import { useReloadKey } from './useReloadKey';

/**
 * Reads `read` after the first frame, again each time the reload key changes. Null until it has read, and whenever the
 * database cannot be read (it is closed): the screen then shows its empty state, never a crash.
 */
function useSnapshot<T>(read: () => T, deps: readonly unknown[]): T | null {
  const reloadKey = useReloadKey();
  const [value, setValue] = useState<T | null>(null);

  useEffect(() => {
    let cancelled = false;
    const handle = setTimeout(() => {
      if (cancelled) {
        return;
      }
      try {
        setValue(read());
      } catch {
        setValue(null);
      }
    }, 0);
    return () => {
      cancelled = true;
      clearTimeout(handle);
    };
    // `read` closes over the deps listed here; the reload key rereads them.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reloadKey, ...deps]);

  return value;
}

/** The statistics of one period, reread on focus, after a rewards change, and at local midnight. */
export function useStatistics(period: Period): Statistics | null {
  return useSnapshot(() => buildStatistics({ db: openUserDb().executor }, period, Date.now()), [period]);
}

/** The reading days in the last `days` days, today included, for the Today card's line. */
export function useReadingDays(days: number): number | null {
  return useSnapshot(() => readingDaysInLast(days, Date.now(), { db: openUserDb().executor }), [days]);
}
