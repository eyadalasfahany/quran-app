import { asc } from 'drizzle-orm';

import type { UserDatabase } from '@/core/db/user/open';
import { readingLog } from '@/core/db/user/schema';

export function liveReadingDaysQuery(db: UserDatabase) {
  return db
    .select({
      date: readingLog.date,
      pages: readingLog.pages,
    })
    .from(readingLog)
    .orderBy(asc(readingLog.date));
}
