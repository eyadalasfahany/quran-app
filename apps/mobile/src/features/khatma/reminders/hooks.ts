import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { asc, eq, sql } from 'drizzle-orm';
import { useMemo } from 'react';

import { openUserDb } from '@/core/db/user/open';
import { khatmaReminders } from '@/core/db/user/schema';

import { type KhatmaReminder, rowToKhatmaReminder } from './repository';

const reminderColumns = {
  id: khatmaReminders.id,
  planId: khatmaReminders.planId,
  enabled: khatmaReminders.enabled,
  triggerType: khatmaReminders.triggerType,
  clockTime: khatmaReminders.clockTime,
  prayer: khatmaReminders.prayer,
  offsetMinutes: khatmaReminders.offsetMinutes,
  notificationIds: khatmaReminders.notificationIds,
  updatedAt: khatmaReminders.updatedAt,
};

/** The reminders of one khatma, live, in the order they were made (the same order as the repository). */
export function useKhatmaReminders(planId: string): KhatmaReminder[] {
  const { db } = openUserDb();
  const { data } = useLiveQuery(
    db
      .select(reminderColumns)
      .from(khatmaReminders)
      .where(eq(khatmaReminders.planId, planId))
      .orderBy(asc(sql`rowid`)),
    [planId],
  );
  return useMemo(() => data.map((row) => rowToKhatmaReminder(row)), [data]);
}

/** Every khatma's reminders, live. */
export function useAllKhatmaReminders(): KhatmaReminder[] {
  const { db } = openUserDb();
  const { data } = useLiveQuery(db.select(reminderColumns).from(khatmaReminders).orderBy(asc(sql`rowid`)));
  return useMemo(() => data.map((row) => rowToKhatmaReminder(row)), [data]);
}
