import { useMemo } from 'react';

import { openContentDb, useContentDb } from '@/core/db/content/open';
import { useClockValue } from '@/core/time/useClockValue';

import { toLocalDateString, useActivePlans, useActivePlanLogs } from '../data';
import { khatmaViews, type KhatmaView } from '../khatma-views';

/** Every active khatma, oldest first. Empty while the content database is not open. */
export function useKhatmaViews(): KhatmaView[] {
  const { ready } = useContentDb();
  const plans = useActivePlans().data;
  const logs = useActivePlanLogs().data;
  const today = useClockValue(toLocalDateString);

  return useMemo(() => {
    if (!ready || plans.length === 0) {
      return [];
    }
    try {
      return khatmaViews({ executor: openContentDb().executor, plans, logs, today });
    } catch {
      return [];
    }
  }, [logs, plans, ready, today]);
}
