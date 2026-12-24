import * as Location from 'expo-location';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { getLocale, i18n } from '@/core/i18n';
import { storage, storageKeys } from '@/core/storage/mmkv';
import { resyncAzkarReminders } from '@/features/azkar/reminders/resync';
import { getHijriAdjustDays } from '@/features/hijri/data/adjustment';
import { shiftLocalDay, toHijri } from '@/features/hijri/data/hijri-date';
import { prayerRollingDays, PRAYER_ROLLING_DAYS, seasonalRollingNights } from '@/features/notifications/budget';
import {
  ensureNotificationChannel,
  ensurePrayerChannel,
  NOTIFICATION_CHANNELS,
  prayerChannelId,
  prunePrayerChannels,
} from '@/features/notifications/channels';
import { ensureReminderPermission, needsExactAlarmAccess } from '@/features/notifications/permission';
import { updateRenewReminder } from '@/features/notifications/renew';
import {
  currentSyncState,
  readSyncState,
  writeSyncState,
  type SyncCoordinates,
} from '@/features/notifications/sync-state';

import { adhanVoiceFile, getPrayerSound, type PrayerSoundId, setPrayerSoundValue } from './adhan-sounds';
import { showExactAlarmPrompt } from './exact-alarm-prompt';
import { BELL_PRAYERS, getBellEnabled, isBellUnset, SEASONAL_BELLS, setBellEnabled, type BellName } from './bells';
import { effectiveIqamahOffsetMinutes, setIqamahOffsetMinutes, type IqamahOffsetMinutes } from './iqamah-offset';
import { getCityById } from './cities';
import {
  getLocationPermissionStatus,
  getStoredLocationSource,
  getStoredManualCityId,
  requestLocationPermissions,
  type CoordinatesOptions,
} from './location';
import { prayerCountryCode } from './country';
import { resolvePrayerCoordinates } from './prayer-coordinates';
import { type NextPrayerName, type PrayerTimesOutput, timesFor } from './prayer-times';
import { seasonalFires, type SeasonalFire } from './seasonal-fires';
import { formatPrayerTime } from './time-format';

/**
 * Local prayer-time notifications (ADR 0030 §3, phase-5 D4, amended by ADR 0047). Each enabled prayer gets a rolling
 * window of its next `PRAYER_ROLLING_DAYS` fire times, computed from the on-device engine (`timesFor`). The sound is
 * one setting for all prayers: a bundled adhan voice, the system sound, or silent. Nothing here touches the network or
 * an account.
 */

/** The route a prayer notification opens: the الصلاة screen (ADR 0030 §4). */
export const PRAYER_ROUTE = '/salah';

const PRAYER_NAME_KEYS = {
  fajr: 'home.salah.fajr',
  dhuhr: 'home.salah.dhuhr',
  asr: 'home.salah.asr',
  maghrib: 'home.salah.maghrib',
  isha: 'home.salah.isha',
} as const satisfies Record<NextPrayerName, string>;

export interface PrayerFire {
  prayer: NextPrayerName;
  date: Date;
}

export interface PrayerNotificationContent {
  title: string;
  body: string;
  data: { route: string };
  /** The bundled file name (with extension), `'default'` for the system sound, or `false` for silent (ADR 0047). */
  sound: string | false;
}

export interface IqamahNotificationContent {
  title: string;
  body: string;
  data: { route: string; kind: 'iqamah' };
  sound: 'default';
}

/**
 * The content `sound` of a prayer sound. Silent is `false`, not an absent key: on iOS (expo-notifications 58) an
 * absent `sound` plays the default sound.
 */
function contentSound(sound: PrayerSoundId): string | false {
  if (sound === 'silent') {
    return false;
  }
  if (sound === 'system') {
    return 'default';
  }
  return adhanVoiceFile(sound);
}

/**
 * The next `window` fire times of each prayer after `now`, in order per prayer. Days are walked from today through
 * `days` days ahead, so every enabled prayer always has `days` future times to offer. Times the engine cannot
 * produce (a non-finite date) are skipped. Without coordinates, or with no prayer, the list is empty.
 */
export function prayerFireDates(
  prayers: readonly NextPrayerName[],
  now: Date,
  coords: SyncCoordinates | null,
  days: number = PRAYER_ROLLING_DAYS,
): PrayerFire[] {
  if (coords === null || prayers.length === 0 || days <= 0) {
    return [];
  }

  const dayTimes: PrayerTimesOutput[] = [];
  for (let index = 0; index <= days; index += 1) {
    const day = new Date(now);
    day.setDate(now.getDate() + index);
    dayTimes.push(timesFor(day, coords));
  }

  const nowMs = now.getTime();
  const fires: PrayerFire[] = [];
  for (const prayer of prayers) {
    const upcoming = dayTimes
      .map((times) => times[prayer].getTime())
      .filter((ms) => Number.isFinite(ms) && ms > nowMs)
      .sort((a, b) => a - b)
      .slice(0, days);
    for (const ms of upcoming) {
      fires.push({ prayer, date: new Date(ms) });
    }
  }
  return fires;
}

/**
 * The next `window` iqamah fire times (prayer/adhan time plus offset) after `now`, per prayer. Empty when offset is 0,
 * without coordinates, or without prayers. Adhan stays at the prayer time; iqamah follows it (ADR 0056).
 */
export function iqamahFireDates(
  prayers: readonly NextPrayerName[],
  now: Date,
  coords: SyncCoordinates | null,
  offsetMinutes: number,
  days: number,
): PrayerFire[] {
  if (offsetMinutes <= 0 || coords === null || prayers.length === 0 || days <= 0) {
    return [];
  }

  const offsetMs = offsetMinutes * 60_000;
  const dayTimes: PrayerTimesOutput[] = [];
  for (let index = 0; index <= days; index += 1) {
    const day = new Date(now);
    day.setDate(now.getDate() + index);
    dayTimes.push(timesFor(day, coords));
  }

  const nowMs = now.getTime();
  const fires: PrayerFire[] = [];
  for (const prayer of prayers) {
    const upcoming = dayTimes
      .map((times) => times[prayer].getTime() + offsetMs)
      .filter((ms) => Number.isFinite(ms) && ms > nowMs)
      .sort((a, b) => a - b)
      .slice(0, days);
    for (const ms of upcoming) {
      fires.push({ prayer, date: new Date(ms) });
    }
  }
  return fires;
}

function manualCityPlaceName(): string | undefined {
  if (getStoredLocationSource() !== 'manual') {
    return undefined;
  }
  const manualCityId = getStoredManualCityId();
  if (manualCityId === undefined) {
    return undefined;
  }
  const city = getCityById(manualCityId);
  if (city === undefined) {
    return undefined;
  }
  return getLocale() === 'ar' ? city.ar : city.en;
}

/** Title «حان وقت صلاة الفجر»; a manual city adds «حسب توقيت …» as the body, current location has none; tap opens الصلاة. */
export function prayerNotificationContent(
  prayer: NextPrayerName,
  sound: PrayerSoundId = getPrayerSound(),
): PrayerNotificationContent {
  const name = i18n.t(PRAYER_NAME_KEYS[prayer]);
  const place = manualCityPlaceName();
  const body = place === undefined ? '' : i18n.t('notifications.prayer.bodyWithPlace', { name, place });
  return {
    title: i18n.t('notifications.prayer.title', { name }),
    body,
    data: { route: PRAYER_ROUTE },
    sound: contentSound(sound),
  };
}

/** System-sound iqamah heads-up; tap opens الصلاة (ADR 0056). */
export function iqamahNotificationContent(prayer: NextPrayerName): IqamahNotificationContent {
  const name = i18n.t(PRAYER_NAME_KEYS[prayer]);
  return {
    title: i18n.t('notifications.iqamah.title', { name }),
    body: i18n.t('notifications.iqamah.body', { name }),
    data: { route: PRAYER_ROUTE, kind: 'iqamah' },
    sound: 'default',
  };
}

export interface SeasonalNotificationContent {
  title: string;
  body: string;
  data: { route: string; kind: 'seasonal' };
  sound: 'default';
}

/**
 * The copy of a seasonal reminder (ADR 0150): the row's own name and detail, so the wording matches the card. System
 * sound, never an adhan voice; tap opens الصلاة.
 */
export function seasonalNotificationContent(fire: SeasonalFire): SeasonalNotificationContent {
  return { ...seasonalCopy(fire), data: { route: PRAYER_ROUTE, kind: 'seasonal' }, sound: 'default' };
}

function seasonalCopy(fire: SeasonalFire): { title: string; body: string } {
  switch (fire.key) {
    case 'taraweeh':
      return { title: i18n.t('salah.seasonal.taraweeh.name'), body: i18n.t('salah.seasonal.taraweeh.detail') };
    case 'zakatFitr':
      return { title: i18n.t('salah.seasonal.zakatFitr.name'), body: i18n.t('salah.seasonal.zakatFitr.detail') };
    case 'lastThird':
      return { title: i18n.t('notifications.seasonal.lastThird.title'), body: i18n.t('salah.seasonal.lastThird.detail') };
    case 'eid': {
      // An eid fire always carries its Eid (see `eidFire`).
      const eid = fire.eid ?? { name: 'fitr' as const, start: fire.date };
      return {
        title: i18n.t(`salah.seasonal.eid.${eid.name}`),
        body: i18n.t('notifications.seasonal.eid.body', { time: formatPrayerTime(eid.start) }),
      };
    }
  }
}

// Android delivers through the channel of the chosen sound (the channel fixes the sound); iOS has no channels and ignores the field.
/** Android delivers prayers with `alarmClock` (ADR 0082) so OEM battery policies don't defer them. */
function prayerTrigger(date: Date, sound: PrayerSoundId): Notifications.NotificationTriggerInput {
  return Platform.OS === 'android'
    ? {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date,
        channelId: prayerChannelId(sound),
        delivery: 'alarmClock',
      }
    : { type: Notifications.SchedulableTriggerInputTypes.DATE, date };
}

/**
 * Iqamah and the seasonal reminders use the system-sound `prayer` channel on Android, never an adhan voice channel
 * (ADR 0056, ADR 0150).
 */
function systemSoundTrigger(date: Date): Notifications.NotificationTriggerInput {
  return Platform.OS === 'android'
    ? {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date,
        channelId: NOTIFICATION_CHANNELS.prayer,
        delivery: 'alarmClock',
      }
    : { type: Notifications.SchedulableTriggerInputTypes.DATE, date };
}

/** The prayers whose bell is on, in the order the times card lists them. */
export function enabledPrayers(): NextPrayerName[] {
  return BELL_PRAYERS.filter((prayer) => getBellEnabled(prayer));
}

/** The seasonal bells that are on (ADR 0150). They are off until the user turns them on. */
export function enabledSeasonal(): (typeof SEASONAL_BELLS)[number][] {
  return SEASONAL_BELLS.filter((bell) => getBellEnabled(bell));
}

const RAMADAN_MONTH = 9;

/** The earliest of `dates` that is set, or null when none is: when the first of several schedules runs out (ADR 0150). */
function earliestDate(dates: readonly (Date | null)[]): Date | null {
  let earliest: Date | null = null;
  for (const date of dates) {
    if (date !== null && (earliest === null || date.getTime() < earliest.getTime())) {
      earliest = date;
    }
  }
  return earliest;
}

/**
 * When the prayer schedule runs out (ADR 0083, 0150): the earliest of the prayers' last fire, the last third's last fire,
 * and Taraweeh's last fire only while Ramadan goes on after that night. Zakat and Eid never run out (one fire each).
 */
function prayerScheduleEnd(prayerLast: Date | null, seasonal: readonly SeasonalFire[], adjustDays: number): Date | null {
  const lastOf = (key: SeasonalFire['key']) => latestFireDate(seasonal.filter((fire) => fire.key === key));
  const taraweehLast = lastOf('taraweeh');
  const taraweehRunsOut =
    taraweehLast !== null && toHijri(shiftLocalDay(taraweehLast, 2), adjustDays)?.month === RAMADAN_MONTH;
  return earliestDate([prayerLast, lastOf('lastThird'), taraweehRunsOut ? taraweehLast : null]);
}

/** The latest fire among `fires`, or null when there is none: where the prayer schedule runs out (ADR 0083). */
function latestFireDate(fires: readonly { date: Date }[]): Date | null {
  let latest: Date | null = null;
  for (const fire of fires) {
    if (latest === null || fire.date.getTime() > latest.getTime()) {
      latest = fire.date;
    }
  }
  return latest;
}

/**
 * Cancels every pending prayer notification, found by its route. The pending list is the source of truth, so an id
 * that was lost (or an orphan from a changed setting) is cancelled too and a re-plan never doubles a notification.
 */
async function cancelPrayerNotifications(): Promise<void> {
  const pending = await Notifications.getAllScheduledNotificationsAsync();
  for (const request of pending) {
    if (request.content.data?.route === PRAYER_ROUTE) {
      await Notifications.cancelScheduledNotificationAsync(request.identifier);
    }
  }
}

/**
 * The settings a schedule depends on besides the day, the time zone and the coordinates: the bells that are on and the
 * location choice (automatic, or the manual city's stored key). A change to any of them re-plans at once.
 */
function scheduleSettings(): string {
  return JSON.stringify({
    prayers: enabledPrayers(),
    // The seasonal bells and the Hijri adjustment move the seasonal fires (ADR 0150).
    seasonal: enabledSeasonal(),
    hijriAdjust: getHijriAdjustDays(),
    sound: getPrayerSound(),
    iqamahOffset: effectiveIqamahOffsetMinutes(),
    source: storage.getString(storageKeys.salah.locationSource) ?? null,
    manualCityId: storage.getString(storageKeys.salah.manualCityId) ?? null,
    manualLat: storage.getNumber(storageKeys.salah.manualLat) ?? null,
    manualLng: storage.getNumber(storageKeys.salah.manualLng) ?? null,
    country: prayerCountryCode() ?? null,
    // Bump when the notification text changes, so pending alerts are rescheduled with the new copy.
    copy: 2,
  });
}

// Kept beside the sync state, under a key derived from it (the shared sync-state record has no room for it).
const settingsKey = `${storageKeys.salah.notificationsSync}.settings`;
// Whether the pending schedule was planned with exact-alarm access (ADR 0082). A change of access re-plans it on the next
// foreground, so inexact notifications become exact (or back) without a launch. Same sibling-key scheme as settingsKey.
const exactAlarmKey = `${storageKeys.salah.notificationsSync}.exactAlarm`;

/**
 * Cancels every prayer notification, then schedules the rolling window for the enabled prayers (idempotent: running
 * it twice gives the same pending set). Records the state and the settings it was computed for, so the foreground check
 * can skip it while nothing moved. A failure part-way clears that record, so the next check plans again.
 */
export async function syncPrayerNotifications({ now, coords }: { now: Date; coords: SyncCoordinates | null }): Promise<void> {
  const prayers = enabledPrayers();
  const offset = effectiveIqamahOffsetMinutes();
  const days = prayerRollingDays(offset);
  const adhanFires = prayerFireDates(prayers, now, coords, days);
  const iqamahFires = iqamahFireDates(prayers, now, coords, offset, days);
  const seasonal = seasonalFires(enabledSeasonal(), now, coords, getHijriAdjustDays(), seasonalRollingNights());
  const sound = getPrayerSound();
  // Read before anything is scheduled, so the record matches the access the schedule was planned with (ADR 0082).
  const exact = !(await needsExactAlarmAccess());
  try {
    await cancelPrayerNotifications();
    await prunePrayerChannels();
    if (adhanFires.length > 0) {
      await ensurePrayerChannel(sound);
    }
    if (iqamahFires.length > 0 || seasonal.length > 0) {
      await ensureNotificationChannel(NOTIFICATION_CHANNELS.prayer);
    }
    for (const fire of adhanFires) {
      await Notifications.scheduleNotificationAsync({
        content: prayerNotificationContent(fire.prayer, sound),
        trigger: prayerTrigger(fire.date, sound),
      });
    }
    for (const fire of iqamahFires) {
      await Notifications.scheduleNotificationAsync({
        content: iqamahNotificationContent(fire.prayer),
        trigger: systemSoundTrigger(fire.date),
      });
    }
    for (const fire of seasonal) {
      await Notifications.scheduleNotificationAsync({
        content: seasonalNotificationContent(fire),
        trigger: systemSoundTrigger(fire.date),
      });
    }
    const prayerLast = latestFireDate([...adhanFires, ...iqamahFires]);
    await updateRenewReminder('prayer', prayerScheduleEnd(prayerLast, seasonal, getHijriAdjustDays()), now);
  } catch (error) {
    storage.remove(storageKeys.salah.notificationsSync);
    storage.remove(settingsKey);
    storage.remove(exactAlarmKey);
    throw error;
  }
  writeSyncState(storageKeys.salah.notificationsSync, currentSyncState(now, coords));
  storage.set(settingsKey, scheduleSettings());
  storage.set(exactAlarmKey, exact);
}

// Two syncs never interleave: a launch, a foreground check and a location change can all start at once, and each
// cancel-then-schedule must finish before the next one reads the pending list.
let queue: Promise<unknown> = Promise.resolve();

function serialized<T>(task: () => Promise<T>): Promise<T> {
  const run = queue.then(task);
  queue = run.catch(() => undefined);
  return run;
}

/**
 * The coordinates a sync needs: read only when a prayer is on, so a GPS fix is never requested for nothing. When the
 * location cannot be read, the last known place stands in, so a missing fix never wipes the schedule (ADR 0083, 0086).
 */
async function coordinatesForSync(options: CoordinatesOptions = {}): Promise<SyncCoordinates | null> {
  if (enabledPrayers().length === 0 && enabledSeasonal().length === 0) {
    return null;
  }
  return (await resolvePrayerCoordinates(options)).coords;
}

/**
 * Re-plans now: app launch, a bell toggle, a location change. Errors are logged, never thrown into the UI, so a
 * notification sync cannot break a tap.
 */
export function resyncPrayerNotifications(now: Date = new Date()): Promise<void> {
  return serialized(async () => {
    try {
      await syncPrayerNotifications({ now, coords: await coordinatesForSync() });
    } catch (error) {
      console.error(error);
    }
  });
}

/**
 * Re-plans only when the local day, the time zone, the settings (bells, location choice) or the exact-alarm access moved
 * since the last sync, or nothing was synced yet. Resolves to whether a sync ran. With no prayer on and nothing synced, it
 * does nothing. An access change is checked only while a prayer is on, since no schedule exists otherwise.
 *
 * The cheap checks come first and the location is read only when one of them has moved: a foreground check with nothing
 * changed reads nothing. A changed day, time zone or exact-alarm access takes the last known position (no GPS fix on the
 * foreground); a changed setting (a bell, or the city) takes the normal read. Coordinates that move on their own are
 * picked up on the next day or launch, not on each foreground.
 */
export function resyncPrayerNotificationsIfNeeded(now: Date = new Date()): Promise<boolean> {
  return serialized(async () => {
    try {
      const previous = readSyncState(storageKeys.salah.notificationsSync);
      if (previous === null && enabledPrayers().length === 0 && enabledSeasonal().length === 0) {
        return false;
      }
      const settingsMoved = storage.getString(settingsKey) !== scheduleSettings();
      const current = currentSyncState(now, null);
      const dayOrZoneMoved =
        previous === null || previous.day !== current.day || previous.timeZone !== current.timeZone;
      const exactAlarmMoved =
        enabledPrayers().length > 0 && storage.getBoolean(exactAlarmKey) !== !(await needsExactAlarmAccess());
      if (!settingsMoved && !dayOrZoneMoved && !exactAlarmMoved) {
        return false;
      }
      const coords = await coordinatesForSync({ lastKnownOnly: !settingsMoved });
      await syncPrayerNotifications({ now, coords });
      return true;
    } catch (error) {
      console.error(error);
      return false;
    }
  });
}

/**
 * Chooses the prayer sound (ADR 0047). No permission prompt: the sound is set on the schedule, not requested. The
 * setting is written first, then the schedule is re-planned once, so no pending item keeps the old sound or channel.
 */
export async function setPrayerSound(id: PrayerSoundId, now: Date = new Date()): Promise<void> {
  setPrayerSoundValue(id);
  await resyncPrayerNotifications(now);
}

/**
 * Sets the global iqamah offset (ADR 0056). Invalid values are ignored. The setting is written first, then the schedule
 * is re-planned once.
 */
export async function setIqamahOffset(minutes: IqamahOffsetMinutes, now: Date = new Date()): Promise<void> {
  setIqamahOffsetMinutes(minutes);
  await resyncPrayerNotifications(now);
}

/**
 * Turns one bell on or off: a prayer, or a seasonal reminder (ADR 0150). Turning on asks for permission first (Arabic
 * rationale is the system prompt); a refusal changes nothing and resolves to false. Every applied change re-plans the
 * schedule once.
 *
 * A seasonal bell takes Azkar's slots (ADR 0150), so the two are re-planned in an order that frees iOS slots before they
 * are used: on, Azkar first (it gives slots up), then the prayer schedule (it takes them); off, the other way round.
 */
export async function setPrayerBell(name: BellName, on: boolean, now: Date = new Date()): Promise<boolean> {
  if (on) {
    const granted = await ensureReminderPermission().catch(() => false);
    if (!granted) {
      return false;
    }
  }
  setBellEnabled(name, on);
  if (!(SEASONAL_BELLS as readonly BellName[]).includes(name)) {
    await resyncPrayerNotifications(now);
  } else if (on) {
    await resyncAzkarReminders(now);
    await resyncPrayerNotifications(now);
  } else {
    await resyncPrayerNotifications(now);
    await resyncAzkarReminders(now);
  }
  return true;
}

let arming: Promise<void> | null = null;

/** Whether a manual city's coordinates are stored (the four keys `setManualLocation` writes). */
function hasManualCoordinates(): boolean {
  return (
    storage.getString(storageKeys.salah.locationSource) === 'manual' &&
    storage.getNumber(storageKeys.salah.manualLat) !== undefined &&
    storage.getNumber(storageKeys.salah.manualLng) !== undefined
  );
}

async function armUnsetBells(now: Date): Promise<void> {
  const unset = BELL_PRAYERS.filter((prayer) => isBellUnset(prayer));
  if (unset.length === 0) {
    return;
  }
  const status = await getLocationPermissionStatus();
  // Read after the await: `setManualLocation` writes four keys in one tick and the first write starts this run, so
  // reading after the await sees all four.
  if (status !== Location.PermissionStatus.GRANTED && !hasManualCoordinates()) {
    return;
  }
  const granted = await ensureReminderPermission();
  let turnedOn = false;
  // Re-read: the user may have set a bell while the system prompt was open.
  for (const prayer of unset) {
    if (isBellUnset(prayer)) {
      setBellEnabled(prayer, granted);
      turnedOn = turnedOn || granted;
    }
  }
  if (granted) {
    await resyncPrayerNotifications(now);
  }
  // Only when a bell actually turned on: a refusal, or nothing left to turn on, shows no prompt (ADR 0064).
  if (turnedOn && (await needsExactAlarmAccess())) {
    showExactAlarmPrompt();
  }
}

/**
 * On by default (ADR 0064): once location is approved or a city is chosen, turns on every bell the user has never set,
 * asking for notification permission first. A refusal records those bells as off, so the prompt is never repeated. A bell the user
 * set keeps its value. A failure leaves the bells unset, so the next launch or foreground tries again. Concurrent calls
 * share one run, so the system prompt shows once. Never rejects.
 */
export function armDefaultPrayerBells(now: Date = new Date()): Promise<void> {
  if (arming === null) {
    arming = armUnsetBells(now)
      .catch((error: unknown) => {
        console.error(error);
      })
      .finally(() => {
        arming = null;
      });
  }
  return arming;
}

/**
 * Shows the system location prompt, then arms the default bells without waiting: the caller's refresh never waits on the
 * notification prompt. Resolves to the location permission status.
 */
export async function requestLocationAndArmBells(): Promise<Location.PermissionStatus> {
  const status = await requestLocationPermissions();
  void armDefaultPrayerBells();
  return status;
}
