import { storage, storageKeys } from '@/core/storage/mmkv';
import { readLastKnownCoordinates } from '@/features/azkar/reminders/last-known-coordinates';
import { resyncAzkarReminders } from '@/features/azkar/reminders/resync';
import type { Coordinates } from '@/features/azkar/reminders/schedule';
import { updateRenewReminder } from '@/features/notifications/renew';
import {
  coordsFromKey,
  currentSyncState,
  needsResync,
  readSyncState,
  writeSyncState,
} from '@/features/notifications/sync-state';
import { resolvePrayerCoordinates, savedPrayerCoordinates } from '@/features/salah/data/prayer-coordinates';

import { cancelKhatmaNotifications, scheduleKhatmaReminders } from './reminder-service';
import { listActiveKhatmaReminders, listKhatmaReminders } from './repository';

/**
 * The khatma reminder sync (ADR 0130 items 9 and 10). Entry points: app start, a return to the foreground when the day,
 * the time zone or the coordinates moved, and every khatma change (the orchestrator calls `resyncKhatmaReminders` after a
 * save, a delete, an end or a completion). Runs are serialized, so two syncs never interleave their cancel and schedule.
 * Errors are logged, never thrown into the UI.
 *
 * Each re-plan frees the khatma slots first, then re-runs the Azkar sync (it takes the slots that are left), then schedules
 * the khatma reminders. The location is read only when an enabled prayer-relative khatma reminder exists, and a foreground
 * check never asks for a new GPS fix: a missing location keeps what the last sync planned.
 */

/** Whether an enabled reminder of an active khatma is prayer-relative, so it needs the location. */
function needsLocation(): boolean {
  return listActiveKhatmaReminders().some((reminder) => reminder.enabled && reminder.triggerType === 'prayer_relative');
}

/** Whether any khatma reminder is enabled, or still has notifications pending (an ended khatma's, for instance). */
function hasLiveReminders(): boolean {
  return listKhatmaReminders().some((reminder) => reminder.enabled || reminder.notificationIds.length > 0);
}

/** Nothing to schedule, and nothing left from an earlier sync to cancel: a deleted reminder's row is gone, but its sync state is not. */
function isIdle(): boolean {
  return !hasLiveReminders() && readSyncState(storageKeys.khatma.remindersSync) === null;
}

/** The coordinates the last sync was made from: a sync that cannot read the location keeps them (ADR 0083). */
function lastSyncedCoordinates(): Coordinates | null {
  return coordsFromKey(readSyncState(storageKeys.khatma.remindersSync)?.coordsKey);
}

async function coordinatesFor(): Promise<Coordinates | null> {
  return needsLocation() ? ((await resolvePrayerCoordinates()).coords ?? lastSyncedCoordinates()) : null;
}

/** The foreground check's coordinates: the last known position or the manual city, never a new fix. */
async function foregroundCoords(): Promise<Coordinates | null> {
  return (await readLastKnownCoordinates()) ?? savedPrayerCoordinates() ?? lastSyncedCoordinates();
}

async function foregroundCoordinatesFor(): Promise<Coordinates | null> {
  return needsLocation() ? foregroundCoords() : null;
}

/** One full re-plan: free the khatma slots, re-plan Azkar into what is left, then schedule the khatma reminders. */
async function replan(now: Date, coords: Coordinates | null): Promise<void> {
  await cancelKhatmaNotifications();
  await resyncAzkarReminders(now);
  const expiry = await scheduleKhatmaReminders({ now, coords });
  if (hasLiveReminders()) {
    writeSyncState(storageKeys.khatma.remindersSync, currentSyncState(now, coords));
  } else {
    storage.remove(storageKeys.khatma.remindersSync);
  }
  await updateRenewReminder('khatma', expiry, now);
}

// Syncs never interleave: a launch, a foreground check and an edit can start together, and each cancel-then-schedule must
// finish before the next one reads the pending list.
let queue: Promise<unknown> = Promise.resolve();

function serialized<T>(task: () => Promise<T>): Promise<T> {
  const run = queue.then(task);
  queue = run.catch(() => undefined);
  return run;
}

/**
 * Re-plans every khatma reminder now (launch, every edit). A plan that is no longer active is cancelled and nothing is
 * scheduled for it. Resolves when the sync has finished; a failure is logged.
 */
export function resyncKhatmaReminders(now: Date = new Date()): Promise<void> {
  return serialized(async () => {
    try {
      if (isIdle()) {
        await updateRenewReminder('khatma', null, now);
        return;
      }
      await replan(now, await coordinatesFor());
    } catch (error) {
      console.error(error);
    }
  });
}

/**
 * Re-plans only when the day, the time zone or the coordinates moved since the last sync. Resolves to whether a sync ran.
 * A foreground check uses the last known position and never asks the device for a new fix.
 */
export function resyncKhatmaRemindersIfNeeded(now: Date = new Date()): Promise<boolean> {
  return serialized(async () => {
    try {
      if (isIdle()) {
        await updateRenewReminder('khatma', null, now);
        return false;
      }
      const previous = readSyncState(storageKeys.khatma.remindersSync);
      const today = currentSyncState(now, null);
      const dayOrZoneChanged = previous === null || previous.day !== today.day || previous.timeZone !== today.timeZone;
      if (dayOrZoneChanged) {
        await replan(now, await foregroundCoordinatesFor());
        return true;
      }
      // Same day and zone: only the location can have moved, and only a prayer-relative reminder uses it.
      if (!needsLocation()) {
        return false;
      }
      const coords = await foregroundCoords();
      if (!needsResync(previous, currentSyncState(now, coords))) {
        return false;
      }
      await replan(now, coords);
      return true;
    } catch (error) {
      console.error(error);
      return false;
    }
  });
}
