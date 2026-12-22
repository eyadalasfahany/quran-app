import * as Notifications from 'expo-notifications';
import { join } from 'node:path';
import type { DatabaseSync } from 'node:sqlite';

import { storage, storageKeys } from '@/core/storage/mmkv';
import { configureUserDatabase } from '@/core/db/user/pragmas';
import type { SqlExecutor } from '@/core/db/sql-executor';
import { saveReminder } from '@/features/azkar/reminders/reminders-repository';
import { resyncAzkarReminders } from '@/features/azkar/reminders/resync';
import { resolvePrayerCoordinates, savedPrayerCoordinates } from '@/features/salah/data/prayer-coordinates';
import { readLastKnownCoordinates } from '@/features/azkar/reminders/last-known-coordinates';
import { updateRenewReminder } from '@/features/notifications/renew';
import { AZKAR_SLOTS, KHATMA_REMINDER_MAX_SLOTS } from '@/features/notifications/budget';

import { applyContentMigrations } from '../../../../jest/apply-content-migrations';
import { openNodeSqlite } from '../../../../jest/node-sqlite-executor';
import { createPlan, endPlan } from '../data/repository';

import { KHATMA_NOTIFICATION_TAG } from './reminder-service';
import { resyncKhatmaReminders, resyncKhatmaRemindersIfNeeded } from './resync';
import { type KhatmaReminderDraft, saveKhatmaReminders } from './repository';

const mockDb: { executor: SqlExecutor | null } = { executor: null };

jest.mock('@/core/db/user/open', () => ({
  openUserDb: () => {
    if (mockDb.executor === null) {
      throw new Error('no test database');
    }
    return { executor: mockDb.executor };
  },
}));
jest.mock('@/features/salah/data/prayer-coordinates', () => ({
  resolvePrayerCoordinates: jest.fn(),
  savedPrayerCoordinates: jest.fn(),
}));
jest.mock('@/features/azkar/reminders/last-known-coordinates', () => ({ readLastKnownCoordinates: jest.fn() }));
jest.mock('@/features/notifications/renew', () => ({ updateRenewReminder: jest.fn() }));
jest.mock('expo-crypto', () => ({
  randomUUID: () => globalThis.crypto.randomUUID(),
}));

const migrationsDir = join(process.cwd(), 'src/core/db/user/migrations');
const LONDON = { lat: 51.5074, lng: -0.1278 };
const NOW = new Date(2026, 11, 22, 10);
const LATER_TODAY = new Date(2026, 11, 22, 18);
const NEXT_DAY = new Date(2026, 11, 23, 10);

const CLOCK: KhatmaReminderDraft = { id: 'clock', enabled: true, triggerType: 'clock', clockTime: '21:00', prayer: null, offsetMinutes: null };
const ASR: KhatmaReminderDraft = { id: 'asr', enabled: true, triggerType: 'prayer_relative', clockTime: null, prayer: 'asr', offsetMinutes: 10 };
const FAJR: KhatmaReminderDraft = { id: 'fajr', enabled: true, triggerType: 'prayer_relative', clockTime: null, prayer: 'fajr', offsetMinutes: 5 };

type Live = { content: { data: { route: string; reminder?: string } }; trigger: Record<string, unknown> };

/** A fake of the native scheduler. `peak` is the most requests that were ever pending at once. */
function fakeScheduler() {
  const live = new Map<string, Live>();
  const state = { peak: 0 };
  let counter = 0;
  jest.mocked(Notifications.scheduleNotificationAsync).mockImplementation((request) => {
    counter += 1;
    const id = `n-${counter}`;
    live.set(id, request as unknown as Live);
    state.peak = Math.max(state.peak, live.size);
    return Promise.resolve(id);
  });
  jest.mocked(Notifications.cancelScheduledNotificationAsync).mockImplementation((id) => {
    live.delete(id);
    return Promise.resolve();
  });
  jest.mocked(Notifications.getAllScheduledNotificationsAsync).mockImplementation(() =>
    Promise.resolve([...live].map(([identifier, request]) => ({ identifier, content: request.content })) as never),
  );
  return { live, state };
}

function khatmaLive(live: Map<string, Live>): Live[] {
  return [...live.values()].filter((request) => request.content.data.reminder === KHATMA_NOTIFICATION_TAG);
}

function azkarLive(live: Map<string, Live>): Live[] {
  return [...live.values()].filter((request) => request.content.data.route.startsWith('/azkar/'));
}

describe('khatma reminder resync', () => {
  let database: DatabaseSync;
  let executor: SqlExecutor;
  let scheduler: ReturnType<typeof fakeScheduler>;
  let planId: string;

  beforeEach(() => {
    const opened = openNodeSqlite(':memory:');
    configureUserDatabase(opened.executor);
    applyContentMigrations(opened.executor, migrationsDir);
    database = opened.database;
    executor = opened.executor;
    mockDb.executor = executor;
    storage.clearAll();
    jest.clearAllMocks();
    scheduler = fakeScheduler();
    jest.mocked(resolvePrayerCoordinates).mockResolvedValue({ coords: LONDON } as never);
    jest.mocked(savedPrayerCoordinates).mockReturnValue(null);
    jest.mocked(readLastKnownCoordinates).mockResolvedValue(null);
    planId = createPlan(
      { durationDays: 30, startVerseId: 1, name: 'FIXTURE plan 1' },
      { db: executor, now: () => NOW.getTime(), uuid: () => 'plan-1' },
    ).id;
  });

  afterEach(() => {
    mockDb.executor = null;
    database.close();
  });

  it('schedules the khatma reminder, and running the sync twice never doubles it', async () => {
    saveKhatmaReminders(planId, [CLOCK]);

    await resyncKhatmaReminders(NOW);
    await resyncKhatmaReminders(NOW);

    expect(khatmaLive(scheduler.live)).toHaveLength(1);
  });

  it('cancels and schedules nothing once the khatma is ended', async () => {
    saveKhatmaReminders(planId, [CLOCK]);
    await resyncKhatmaReminders(NOW);

    endPlan(planId, 'completed', { db: executor, now: () => NOW.getTime() });
    await resyncKhatmaReminders(NOW);

    expect(khatmaLive(scheduler.live)).toEqual([]);
    expect(updateRenewReminder).toHaveBeenLastCalledWith('khatma', null, NOW);
  });

  it('cancels the notification of a deleted reminder, the only one', async () => {
    saveKhatmaReminders(planId, [CLOCK]);
    await resyncKhatmaReminders(NOW);

    saveKhatmaReminders(planId, []);
    await resyncKhatmaReminders(NOW);

    expect(khatmaLive(scheduler.live)).toEqual([]);
    expect(storage.getString(storageKeys.khatma.remindersSync)).toBeUndefined();
  });

  it('never doubles an Azkar reminder when both syncs start together (app launch)', async () => {
    saveReminder(
      { targetType: 'category', targetKey: 'morning', enabled: true, triggerType: 'clock', clockTime: '06:00', prayer: null, offsetMinutes: null },
      { db: executor, now: () => NOW.getTime(), uuid: () => 'azkar-morning' },
    );
    saveKhatmaReminders(planId, [CLOCK]);

    await Promise.all([resyncAzkarReminders(NOW), resyncKhatmaReminders(NOW)]);

    expect(azkarLive(scheduler.live)).toHaveLength(1);
  });

  it('reports the last prayer fire to the renew reminder', async () => {
    saveKhatmaReminders(planId, [ASR]);

    await resyncKhatmaReminders(NOW);

    expect(updateRenewReminder).toHaveBeenLastCalledWith('khatma', expect.any(Date), NOW);
    const last = (updateRenewReminder as jest.Mock).mock.calls.at(-1)?.[1] as Date;
    expect(last.getTime()).toBeGreaterThan(NOW.getTime());
  });

  it('keeps the last sync when the location cannot be read now', async () => {
    saveKhatmaReminders(planId, [ASR]);
    await resyncKhatmaReminders(NOW);
    const planned = khatmaLive(scheduler.live).length;
    jest.mocked(resolvePrayerCoordinates).mockResolvedValue({ coords: null } as never);

    await resyncKhatmaReminders(NOW);

    expect(khatmaLive(scheduler.live)).toHaveLength(planned);
    expect(planned).toBeGreaterThan(0);
  });

  it('keeps the total of khatma and Azkar notifications within the iOS budget while the khatma slots change', async () => {
    const azkarTargets = ['morning', 'evening', 'sleep', 'wakeup', 'after-salah'];
    for (const targetKey of azkarTargets) {
      saveReminder(
        { targetType: 'category', targetKey, enabled: true, triggerType: 'prayer_relative', clockTime: null, prayer: 'fajr', offsetMinutes: 10 },
        { db: executor, now: () => NOW.getTime(), uuid: () => `azkar-${targetKey}` },
      );
    }
    saveKhatmaReminders(planId, [ASR, FAJR]);

    await resyncKhatmaReminders(NOW);
    expect(khatmaLive(scheduler.live).length + azkarLive(scheduler.live).length).toBeLessThanOrEqual(AZKAR_SLOTS);
    const withTwo = khatmaLive(scheduler.live).length;
    expect(withTwo).toBeLessThanOrEqual(KHATMA_REMINDER_MAX_SLOTS);

    saveKhatmaReminders(planId, [{ ...ASR, enabled: false }, FAJR]);
    await resyncKhatmaReminders(NOW);

    expect(khatmaLive(scheduler.live).length).toBeLessThan(withTwo);
    expect(scheduler.state.peak).toBeLessThanOrEqual(AZKAR_SLOTS);
  });

  it('does nothing on a foreground check the same day and zone, and never reads a new fix', async () => {
    saveKhatmaReminders(planId, [ASR]);
    await resyncKhatmaReminders(NOW);
    jest.mocked(resolvePrayerCoordinates).mockClear();

    const ran = await resyncKhatmaRemindersIfNeeded(LATER_TODAY);

    expect(ran).toBe(false);
    expect(resolvePrayerCoordinates).not.toHaveBeenCalled();
  });

  it('re-plans on a foreground check on a new day', async () => {
    saveKhatmaReminders(planId, [CLOCK]);
    await resyncKhatmaReminders(NOW);

    const ran = await resyncKhatmaRemindersIfNeeded(NEXT_DAY);

    expect(ran).toBe(true);
    expect(khatmaLive(scheduler.live)).toHaveLength(1);
  });

  it('never reads the location for a clock reminder on a foreground check', async () => {
    saveKhatmaReminders(planId, [CLOCK]);
    await resyncKhatmaReminders(NOW);
    jest.mocked(readLastKnownCoordinates).mockClear();

    await resyncKhatmaRemindersIfNeeded(NEXT_DAY);

    expect(readLastKnownCoordinates).not.toHaveBeenCalled();
    expect(resolvePrayerCoordinates).not.toHaveBeenCalled();
  });

  it('logs a failure from the scheduler and never throws to the UI', async () => {
    saveKhatmaReminders(planId, [CLOCK]);
    jest.mocked(Notifications.scheduleNotificationAsync).mockRejectedValueOnce(new Error('denied'));
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => undefined);

    await expect(resyncKhatmaReminders(NOW)).resolves.toBeUndefined();

    expect(consoleError).toHaveBeenCalled();
    consoleError.mockRestore();
  });

  it('writes the sync state the foreground check compares against', async () => {
    saveKhatmaReminders(planId, [CLOCK]);

    await resyncKhatmaReminders(NOW);

    expect(storage.getString(storageKeys.khatma.remindersSync)).toBeDefined();
  });
});
