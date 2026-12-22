import { join } from 'node:path';
import type { DatabaseSync } from 'node:sqlite';

import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { i18n } from '@/core/i18n';
import { configureUserDatabase } from '@/core/db/user/pragmas';
import type { SqlExecutor } from '@/core/db/sql-executor';
import { AZKAR_ROLLING_DAYS } from '@/features/notifications/budget';

import { applyContentMigrations } from '../../../../jest/apply-content-migrations';
import { openNodeSqlite } from '../../../../jest/node-sqlite-executor';
import { createPlan, endPlan } from '../data/repository';

import { cancelKhatmaNotifications, KHATMA_NOTIFICATION_TAG, khatmaReminderContent, scheduleKhatmaReminders } from './reminder-service';
import { type KhatmaReminderDraft, type KhatmaReminderStore, listKhatmaRemindersForPlan, saveKhatmaReminder } from './repository';

jest.mock('expo-crypto', () => ({
  randomUUID: () => globalThis.crypto.randomUUID(),
}));

const migrationsDir = join(process.cwd(), 'src/core/db/user/migrations');
const LONDON = { lat: 51.5074, lng: -0.1278 };
const NOW = new Date(2026, 11, 22, 10);

const CLOCK_21: KhatmaReminderDraft = { id: 'clock', enabled: true, triggerType: 'clock', clockTime: '21:00', prayer: null, offsetMinutes: null };
const AFTER_ASR: KhatmaReminderDraft = { id: 'asr', enabled: true, triggerType: 'prayer_relative', clockTime: null, prayer: 'asr', offsetMinutes: 10 };

type Scheduled = {
  content: { title: string; body: string; data: { route: string; reminder?: string }; sound: string };
  trigger: Record<string, unknown>;
};

/** A fake of the native scheduler: schedule adds an id, cancel removes it. `live` is what the device still delivers. */
function fakeScheduler() {
  const live = new Map<string, Scheduled>();
  let counter = 0;
  jest.mocked(Notifications.scheduleNotificationAsync).mockImplementation((request) => {
    counter += 1;
    const id = `n-${counter}`;
    live.set(id, request as unknown as Scheduled);
    return Promise.resolve(id);
  });
  jest.mocked(Notifications.cancelScheduledNotificationAsync).mockImplementation((id) => {
    live.delete(id);
    return Promise.resolve();
  });
  jest.mocked(Notifications.getAllScheduledNotificationsAsync).mockImplementation(() =>
    Promise.resolve([...live].map(([identifier, request]) => ({ identifier, content: request.content })) as never),
  );
  return live;
}

function khatmaLive(live: Map<string, Scheduled>): Scheduled[] {
  return [...live.values()].filter((request) => request.content.data.reminder === KHATMA_NOTIFICATION_TAG);
}

describe('khatma reminder scheduling', () => {
  let database: DatabaseSync;
  let store: KhatmaReminderStore & { db: SqlExecutor };
  let live: Map<string, Scheduled>;
  let planId: string;

  beforeEach(async () => {
    const opened = openNodeSqlite(':memory:');
    configureUserDatabase(opened.executor);
    applyContentMigrations(opened.executor, migrationsDir);
    database = opened.database;
    store = { db: opened.executor, now: () => NOW.getTime() };
    jest.clearAllMocks();
    live = fakeScheduler();
    await i18n.changeLanguage('ar');
    planId = createPlan({ durationDays: 30, startVerseId: 1, name: 'FIXTURE plan 1' }, { db: store.db, now: () => NOW.getTime(), uuid: () => 'plan-1' }).id;
  });

  afterEach(() => {
    database.close();
  });

  it('names the khatma and gives no page count, and opens it on tap', () => {
    const content = khatmaReminderContent({
      ...CLOCK_21,
      planId,
      notificationIds: [],
      updatedAt: 0,
      planName: 'FIXTURE plan 1',
      planDurationDays: 30,
      startDate: '2026-12-22',
    });

    expect(content).toEqual({
      title: 'FIXTURE plan 1',
      body: i18n.t('khatma.reminders.notificationBody'),
      data: { route: `/khatma/${planId}`, reminder: 'khatma' },
      sound: 'default',
    });
  });

  it('schedules a clock reminder as one repeating daily trigger on iOS, with no channel', async () => {
    saveKhatmaReminder(planId, CLOCK_21, store);

    await scheduleKhatmaReminders({ now: NOW, coords: null, store });

    expect(khatmaLive(live).map((request) => request.trigger)).toEqual([{ type: 'calendar', hour: 21, minute: 0, repeats: true }]);
    expect(listKhatmaRemindersForPlan(planId, store)[0]?.notificationIds).toHaveLength(1);
  });

  it('schedules the same reminder as a daily trigger on the goals channel on Android', async () => {
    const restore = jest.replaceProperty(Platform, 'OS', 'android');
    try {
      saveKhatmaReminder(planId, CLOCK_21, store);

      await scheduleKhatmaReminders({ now: NOW, coords: null, store });

      expect(khatmaLive(live).map((request) => request.trigger)).toEqual([
        { type: 'daily', hour: 21, minute: 0, channelId: 'goals' },
      ]);
    } finally {
      restore.restore();
    }
  });

  it('holds a future khatma to one date trigger on its start day, with no repeat before it starts', async () => {
    const future = createPlan(
      { durationDays: 10, startVerseId: 1, startDate: '2027-01-05' },
      { db: store.db, now: () => NOW.getTime(), uuid: () => 'plan-future' },
    ).id;
    saveKhatmaReminder(future, CLOCK_21, store);

    await scheduleKhatmaReminders({ now: NOW, coords: null, store });

    expect(khatmaLive(live).map((request) => request.trigger)).toEqual([{ type: 'date', date: new Date(2027, 0, 5, 21, 0) }]);
  });

  it('schedules nothing for a khatma that has ended, or for a disabled reminder', async () => {
    const ended = createPlan({ durationDays: 10, startVerseId: 1 }, { db: store.db, now: () => NOW.getTime(), uuid: () => 'plan-old' }).id;
    saveKhatmaReminder(ended, { ...CLOCK_21, id: 'ended' }, store);
    endPlan(ended, 'completed', store);
    saveKhatmaReminder(planId, { ...CLOCK_21, id: 'off', enabled: false }, store);

    await scheduleKhatmaReminders({ now: NOW, coords: LONDON, store });

    expect(khatmaLive(live)).toEqual([]);
    expect(listKhatmaRemindersForPlan(ended, store)[0]?.notificationIds).toEqual([]);
  });

  it('schedules prayer-relative DATE triggers for up to the Azkar window, and reports the last one as the expiry', async () => {
    saveKhatmaReminder(planId, AFTER_ASR, store);

    const expiry = await scheduleKhatmaReminders({ now: NOW, coords: LONDON, store });

    const triggers = khatmaLive(live).map((request) => request.trigger);
    expect(triggers).toHaveLength(AZKAR_ROLLING_DAYS);
    expect(triggers.every((trigger) => trigger.type === 'date')).toBe(true);
    expect(expiry).toEqual((triggers.at(-1) as { date: Date }).date);
  });

  it('schedules nothing for a prayer-relative reminder without coordinates', async () => {
    saveKhatmaReminder(planId, AFTER_ASR, store);

    const expiry = await scheduleKhatmaReminders({ now: NOW, coords: null, store });

    expect(khatmaLive(live)).toEqual([]);
    expect(expiry).toBeNull();
  });

  it('starts prayer-relative triggers on the start day, never before it', async () => {
    const future = createPlan(
      { durationDays: 10, startVerseId: 1, startDate: '2027-01-05' },
      { db: store.db, now: () => NOW.getTime(), uuid: () => 'plan-prayer' },
    ).id;
    saveKhatmaReminder(future, AFTER_ASR, store);

    await scheduleKhatmaReminders({ now: NOW, coords: LONDON, store });

    const dates = khatmaLive(live).map((request) => (request.trigger as { date: Date }).date);
    expect(dates.length).toBeGreaterThan(0);
    expect(dates.every((date) => date >= new Date(2027, 0, 5))).toBe(true);
  });

  it('cancels the stored ids and any pending khatma request that is not stored', async () => {
    saveKhatmaReminder(planId, CLOCK_21, store);
    await scheduleKhatmaReminders({ now: NOW, coords: null, store });
    await Notifications.scheduleNotificationAsync({
      content: { title: 'x', body: 'y', data: { route: '/khatma/old', reminder: KHATMA_NOTIFICATION_TAG }, sound: 'default' },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: NOW },
    });

    await cancelKhatmaNotifications(store);

    expect(khatmaLive(live)).toEqual([]);
    expect(listKhatmaRemindersForPlan(planId, store)[0]?.notificationIds).toEqual([]);
  });
});
