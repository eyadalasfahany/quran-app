import { useLiveQuery } from 'drizzle-orm/expo-sqlite';

import { openUserDb } from '@/core/db/user/open';

import {
  liveActivePlanLogsQuery,
  liveActivePlansQuery,
  liveCompletedPlansQuery,
  liveKhatmaMarkerQuery,
  livePlanLogsQuery,
  livePlanQuery,
} from './live-queries';

/** Every active khatma, oldest first (ADR 0130). */
export function useActivePlans() {
  const { db } = openUserDb();
  return useLiveQuery(liveActivePlansQuery(db));
}

/** The logs of every active khatma. */
export function useActivePlanLogs() {
  const { db } = openUserDb();
  return useLiveQuery(liveActivePlanLogsQuery(db));
}

/** Finished khatmas, newest first. */
export function useCompletedPlans() {
  const { db } = openUserDb();
  return useLiveQuery(liveCompletedPlansQuery(db));
}

/** One khatma in any state, by id. */
export function usePlan(planId: string) {
  const { db } = openUserDb();
  return useLiveQuery(livePlanQuery(db, planId), [planId]);
}

export function usePlanLogs(planId: string | null | undefined) {
  const { db } = openUserDb();
  return useLiveQuery(livePlanLogsQuery(db, planId), [planId ?? '']);
}

export function useKhatmaMarkerVerseId(planId: string | null | undefined): number | null {
  const { db } = openUserDb();
  const { data } = useLiveQuery(liveKhatmaMarkerQuery(db, planId), [planId ?? '']);
  const markerVerseId = data[0]?.markerVerseId;
  return markerVerseId ?? null;
}
