import { join } from 'node:path';
import type { DatabaseSync } from 'node:sqlite';

import { configureUserDatabase } from '@/core/db/user/pragmas';
import type { SqlExecutor } from '@/core/db/sql-executor';

import { applyContentMigrations } from '../../../../jest/apply-content-migrations';
import { openNodeSqlite } from '../../../../jest/node-sqlite-executor';
import { createPlan, endPlan } from '../data/repository';

import {
  deleteKhatmaReminder,
  draftOf,
  type KhatmaReminder,
  type KhatmaReminderDraft,
  type KhatmaReminderStore,
  listActiveKhatmaReminders,
  listKhatmaReminders,
  listKhatmaRemindersForPlan,
  rowToKhatmaReminder,
  saveKhatmaReminder,
  saveKhatmaReminders,
  setKhatmaNotificationIds,
} from './repository';

jest.mock('expo-crypto', () => ({
  randomUUID: () => globalThis.crypto.randomUUID(),
}));

const migrationsDir = join(process.cwd(), 'src/core/db/user/migrations');
const NOW = new Date(2026, 11, 22, 10).getTime();

const CLOCK: KhatmaReminderDraft = {
  id: 'reminder-clock',
  enabled: true,
  triggerType: 'clock',
  clockTime: '21:00',
  prayer: null,
  offsetMinutes: null,
};

const AFTER_FAJR: KhatmaReminderDraft = {
  id: 'reminder-fajr',
  enabled: false,
  triggerType: 'prayer_relative',
  clockTime: null,
  prayer: 'fajr',
  offsetMinutes: 10,
};

function openUser(): { database: DatabaseSync; store: KhatmaReminderStore & { db: SqlExecutor } } {
  const opened = openNodeSqlite(':memory:');
  configureUserDatabase(opened.executor);
  applyContentMigrations(opened.executor, migrationsDir);
  return { database: opened.database, store: { db: opened.executor, now: () => NOW } };
}

describe('khatma reminders repository', () => {
  let database: DatabaseSync;
  let store: KhatmaReminderStore & { db: SqlExecutor };
  let planId: string;

  beforeEach(() => {
    ({ database, store } = openUser());
    planId = createPlan({ durationDays: 30, startVerseId: 1, name: 'FIXTURE plan 1' }, { db: store.db, now: () => NOW, uuid: () => 'plan-1' }).id;
  });

  afterEach(() => {
    database.close();
  });

  it('inserts a reminder with no notification ids and the save time', () => {
    saveKhatmaReminder(planId, CLOCK, store);

    expect(listKhatmaRemindersForPlan(planId, store)).toEqual([
      { ...CLOCK, planId, notificationIds: [], updatedAt: NOW },
    ]);
  });

  it('updates a stored reminder in place and keeps its notification ids', () => {
    saveKhatmaReminder(planId, CLOCK, store);
    setKhatmaNotificationIds(CLOCK.id, ['n-1', 'n-2'], store);

    saveKhatmaReminder(planId, { ...CLOCK, clockTime: '22:30' }, store);

    const [stored] = listKhatmaRemindersForPlan(planId, store);
    expect(stored?.clockTime).toBe('22:30');
    expect(stored?.notificationIds).toEqual(['n-1', 'n-2']);
    expect(listKhatmaReminders(store)).toHaveLength(1);
  });

  it('stores a prayer-relative reminder with its prayer and offset', () => {
    saveKhatmaReminder(planId, AFTER_FAJR, store);

    expect(listKhatmaRemindersForPlan(planId, store)[0]).toMatchObject({
      enabled: false,
      triggerType: 'prayer_relative',
      prayer: 'fajr',
      offsetMinutes: 10,
    });
  });

  it('replaces a khatma reminders with the drafts: inserts, updates and deletes, and leaves other khatmas alone', () => {
    const otherPlan = createPlan({ durationDays: 7, startVerseId: 1 }, { db: store.db, now: () => NOW, uuid: () => 'plan-2' }).id;
    saveKhatmaReminder(otherPlan, { ...CLOCK, id: 'other' }, store);
    saveKhatmaReminder(planId, CLOCK, store);
    saveKhatmaReminder(planId, AFTER_FAJR, store);

    saveKhatmaReminders(planId, [{ ...CLOCK, clockTime: '06:00' }, { ...CLOCK, id: 'added', clockTime: '18:00' }], store);

    expect(listKhatmaRemindersForPlan(planId, store).map((reminder) => [reminder.id, reminder.clockTime])).toEqual([
      ['reminder-clock', '06:00'],
      ['added', '18:00'],
    ]);
    expect(listKhatmaRemindersForPlan(otherPlan, store).map((reminder) => reminder.id)).toEqual(['other']);
  });

  it('clears the notification ids when none are pending, and deletes one reminder', () => {
    saveKhatmaReminder(planId, CLOCK, store);
    setKhatmaNotificationIds(CLOCK.id, ['n-1'], store);
    setKhatmaNotificationIds(CLOCK.id, [], store);
    expect(listKhatmaRemindersForPlan(planId, store)[0]?.notificationIds).toEqual([]);

    deleteKhatmaReminder(CLOCK.id, store);

    expect(listKhatmaReminders(store)).toEqual([]);
  });

  it('lists only the reminders of active khatmas, with the plan fields a notification needs', () => {
    const ended = createPlan({ durationDays: 7, startVerseId: 1, name: 'FIXTURE plan 2' }, { db: store.db, now: () => NOW, uuid: () => 'plan-2' }).id;
    saveKhatmaReminder(planId, CLOCK, store);
    saveKhatmaReminder(ended, { ...CLOCK, id: 'ended' }, store);
    endPlan(ended, 'completed', { db: store.db, now: () => NOW });

    expect(listActiveKhatmaReminders(store)).toEqual([
      expect.objectContaining({ id: CLOCK.id, planId, planName: 'FIXTURE plan 1', planDurationDays: 30, startDate: '2026-12-22' }),
    ]);
  });

  it('keeps a reminder of a khatma that starts in the future among the active ones', () => {
    const future = createPlan(
      { durationDays: 10, startVerseId: 1, startDate: '2027-01-05' },
      { db: store.db, now: () => NOW, uuid: () => 'plan-future' },
    ).id;
    saveKhatmaReminder(future, { ...CLOCK, id: 'future' }, store);

    expect(listActiveKhatmaReminders(store).map((reminder) => reminder.startDate)).toEqual(['2027-01-05']);
  });

  it('maps a stored row and refuses an unknown trigger', () => {
    const row = {
      id: 'x',
      planId,
      enabled: 1,
      triggerType: 'clock',
      clockTime: '07:00',
      prayer: null,
      offsetMinutes: null,
      notificationIds: '["n-9"]',
      updatedAt: NOW,
    };
    expect(rowToKhatmaReminder(row)).toMatchObject({ enabled: true, notificationIds: ['n-9'] });
    expect(() => rowToKhatmaReminder({ ...row, triggerType: 'weekly' })).toThrow('Unknown khatma reminder trigger');
  });

  it('drops the plan fields and the sync ids from a stored reminder', () => {
    saveKhatmaReminder(planId, CLOCK, store);
    setKhatmaNotificationIds(CLOCK.id, ['n-1'], store);
    const stored: KhatmaReminder = listKhatmaRemindersForPlan(planId, store)[0] as KhatmaReminder;

    expect(draftOf(stored)).toEqual(CLOCK);
  });
});
