import { join } from 'node:path';
import type { DatabaseSync } from 'node:sqlite';

import { azkarSlots, khatmaSlotsUsed, planAzkarBudget } from '@/features/azkar/reminders/budget-plan';
import { saveReminder } from '@/features/azkar/reminders/reminders-repository';
import { AZKAR_ROLLING_DAYS, AZKAR_SLOTS, KHATMA_REMINDER_MAX_SLOTS } from '@/features/notifications/budget';
import { configureUserDatabase } from '@/core/db/user/pragmas';
import type { SqlExecutor } from '@/core/db/sql-executor';

import { applyContentMigrations } from '../../../../jest/apply-content-migrations';
import { openNodeSqlite } from '../../../../jest/node-sqlite-executor';
import { createPlan, endPlan } from '../data/repository';

import { canScheduleKhatmaReminder, planKhatmaBudget } from './budget-plan';
import { type KhatmaReminderDraft, type KhatmaReminderStore, saveKhatmaReminder } from './repository';

jest.mock('expo-crypto', () => ({
  randomUUID: () => globalThis.crypto.randomUUID(),
}));

const migrationsDir = join(process.cwd(), 'src/core/db/user/migrations');
const NOW = new Date(2026, 11, 22, 10).getTime();

function clock(id: string, updatedAt: number, enabled = true): KhatmaReminderDraft & { updatedAt: number } {
  return { id, enabled, triggerType: 'clock', clockTime: '21:00', prayer: null, offsetMinutes: null, updatedAt };
}

function afterPrayer(id: string, updatedAt: number): KhatmaReminderDraft & { updatedAt: number } {
  return { id, enabled: true, triggerType: 'prayer_relative', clockTime: null, prayer: 'asr', offsetMinutes: 5, updatedAt };
}

const clockDraft = (id: string): KhatmaReminderDraft => ({
  id,
  enabled: true,
  triggerType: 'clock',
  clockTime: '21:00',
  prayer: null,
  offsetMinutes: null,
});

const prayerDraft = (id: string): KhatmaReminderDraft => ({
  id,
  enabled: true,
  triggerType: 'prayer_relative',
  clockTime: null,
  prayer: 'asr',
  offsetMinutes: 5,
});

function total(windows: Map<string, number>): number {
  return [...windows.values()].reduce((sum, window) => sum + window, 0);
}

describe('planKhatmaBudget', () => {
  it('caps the khatma reminders at 8 slots, and the newest clock reminder gives way', () => {
    const reminders = Array.from({ length: 9 }, (_, index) => clock(`r-${index}`, index));

    const plan = planKhatmaBudget(reminders);

    expect(KHATMA_REMINDER_MAX_SLOTS).toBe(8);
    expect(total(plan.windows)).toBe(8);
    expect(plan.unscheduled).toEqual(['r-8']);
  });

  it('gives each prayer reminder its full window when the total fits in the cap', () => {
    const plan = planKhatmaBudget([afterPrayer('a', 1), afterPrayer('b', 2)]);

    expect(plan.windows.get('a')).toBe(AZKAR_ROLLING_DAYS);
    expect(plan.windows.get('b')).toBe(AZKAR_ROLLING_DAYS);
    expect(plan.unscheduled).toEqual([]);
  });

  it('shrinks the newer prayer windows first when the cap is short', () => {
    const plan = planKhatmaBudget([afterPrayer('a', 1), afterPrayer('b', 2), afterPrayer('c', 3)]);

    expect(plan.windows.get('a')).toBe(4);
    expect(plan.windows.get('b')).toBe(3);
    expect(plan.windows.get('c')).toBe(1);
    expect(total(plan.windows)).toBe(KHATMA_REMINDER_MAX_SLOTS);
  });

  it('ignores disabled and incomplete reminders', () => {
    const plan = planKhatmaBudget([clock('off', 1, false), { ...clock('no-time', 2), clockTime: null }]);

    expect(plan.windows.size).toBe(0);
    expect(plan.unscheduled).toEqual([]);
  });
});

describe('khatma slots in the Azkar pool', () => {
  let database: DatabaseSync;
  let store: KhatmaReminderStore & { db: SqlExecutor };

  beforeEach(() => {
    const opened = openNodeSqlite(':memory:');
    configureUserDatabase(opened.executor);
    applyContentMigrations(opened.executor, migrationsDir);
    database = opened.database;
    store = { db: opened.executor, now: () => NOW };
  });

  afterEach(() => {
    database.close();
  });

  function activePlan(id: string): string {
    return createPlan({ durationDays: 30, startVerseId: 1 }, { db: store.db, now: () => NOW, uuid: () => id }).id;
  }

  it('leaves Azkar its full 20 slots while no khatma reminder is on', () => {
    expect(khatmaSlotsUsed(store)).toBe(0);
    expect(azkarSlots(store)).toBe(AZKAR_SLOTS);
  });

  it('uses one slot per clock reminder and the prayer windows of the others, and gives Azkar the rest', () => {
    const plan = activePlan('plan-a');
    saveKhatmaReminder(plan, clockDraft('clock-a'), store);
    saveKhatmaReminder(plan, prayerDraft('pray-a'), store);

    expect(khatmaSlotsUsed(store)).toBe(1 + AZKAR_ROLLING_DAYS);
    expect(azkarSlots(store)).toBe(AZKAR_SLOTS - 1 - AZKAR_ROLLING_DAYS);
  });

  it('never gives khatma reminders more than 8 of the Azkar 20', () => {
    const plan = activePlan('plan-b');
    for (let index = 0; index < 4; index += 1) {
      saveKhatmaReminder(plan, prayerDraft(`pray-${index}`), store);
    }

    expect(khatmaSlotsUsed(store)).toBe(KHATMA_REMINDER_MAX_SLOTS);
    expect(azkarSlots(store)).toBe(AZKAR_SLOTS - KHATMA_REMINDER_MAX_SLOTS);
  });

  it('frees the slots of a khatma that has ended', () => {
    const plan = activePlan('plan-c');
    saveKhatmaReminder(plan, clockDraft('clock-c'), store);
    endPlan(plan, 'completed', store);

    expect(khatmaSlotsUsed(store)).toBe(0);
  });

  it('keeps the Azkar windows within the 20 slots alongside the khatma reminders', () => {
    const plan = activePlan('plan-d');
    saveKhatmaReminder(plan, prayerDraft('pray-d'), store);
    saveReminder(
      {
        targetType: 'category',
        targetKey: 'morning',
        enabled: true,
        triggerType: 'prayer_relative',
        clockTime: null,
        prayer: 'fajr',
        offsetMinutes: 10,
      },
      { db: store.db, now: () => NOW, uuid: () => 'azkar-d' },
    );

    const azkar = planAzkarBudget(
      [{ id: 'azkar-d', targetType: 'category', enabled: true, triggerType: 'prayer_relative', clockTime: null, prayer: 'fajr', offsetMinutes: 10, updatedAt: NOW }],
      azkarSlots(store),
    );

    expect(total(azkar.windows) + khatmaSlotsUsed(store)).toBeLessThanOrEqual(AZKAR_SLOTS);
  });
});

describe('canScheduleKhatmaReminder', () => {
  let database: DatabaseSync;
  let store: KhatmaReminderStore & { db: SqlExecutor };

  beforeEach(() => {
    const opened = openNodeSqlite(':memory:');
    configureUserDatabase(opened.executor);
    applyContentMigrations(opened.executor, migrationsDir);
    database = opened.database;
    store = { db: opened.executor, now: () => NOW };
  });

  afterEach(() => {
    database.close();
  });

  const draftOf = (id: string): KhatmaReminderDraft => ({ id, enabled: true, triggerType: 'clock', clockTime: '08:00', prayer: null, offsetMinutes: null });

  it('is true while a slot is free, and false for the ninth clock reminder', () => {
    const plan = createPlan({ durationDays: 30, startVerseId: 1 }, { db: store.db, now: () => NOW, uuid: () => 'plan-e' }).id;
    for (let index = 0; index < 7; index += 1) {
      saveKhatmaReminder(plan, draftOf(`stored-${index}`), { ...store, now: () => NOW - 60_000 + index });
    }
    expect(canScheduleKhatmaReminder(draftOf('eighth'), [], store)).toBe(true);

    saveKhatmaReminder(plan, draftOf('eighth'), { ...store, now: () => NOW - 60_000 + 7 });
    expect(canScheduleKhatmaReminder(draftOf('ninth'), [], store)).toBe(false);
  });

  it('counts the sibling drafts of a form that is not saved yet', () => {
    const siblings = Array.from({ length: 8 }, (_, index) => draftOf(`form-${index}`));

    expect(canScheduleKhatmaReminder(draftOf('new'), siblings, store)).toBe(false);
    expect(canScheduleKhatmaReminder(siblings[0] as KhatmaReminderDraft, siblings, store)).toBe(true);
  });
});
