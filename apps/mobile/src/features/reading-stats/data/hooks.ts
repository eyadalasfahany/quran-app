import { useLiveQuery } from 'drizzle-orm/expo-sqlite';

import { openUserDb } from '@/core/db/user/open';

import { liveReadingDaysQuery } from './live-queries';
import type { DayPages } from './types';

export function useReadingDays(): DayPages[] {
  const { db } = openUserDb();
  const { data } = useLiveQuery(liveReadingDaysQuery(db));
  return data;
}
