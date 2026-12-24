import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { i18n } from '@/core/i18n';
import { storage, storageKeys } from '@/core/storage/mmkv';
import { resyncAzkarReminders } from '@/features/azkar/reminders/resync';
import { setHijriAdjustDays } from '@/features/hijri/data/adjustment';
import { NOTIFICATION_CHANNELS } from '@/features/notifications/channels';

import { getCoordinates } from './location';
import {
  enabledSeasonal,
  resyncPrayerNotifications,
  resyncPrayerNotificationsIfNeeded,
  seasonalNotificationContent,
  setPrayerBell,
  syncPrayerNotifications,
} from './notifications';
import { formatPrayerTime } from './time-format';

// Seasonal reminders (ADR 0150): scheduled by the same sync as the prayers. Makkah, 1 Ramadan 1448 is 8 Feb 2027.
jest.mock('./location', () => ({
  ...jest.requireActual('./location'),
  getCoordinates: jest.fn(),
  getLocationPermissionStatus: jest.fn(() => Promise.resolve('granted')),
  requestLocationPermissions: jest.fn(() => Promise.resolve('granted')),
}));

jest.mock('@/features/azkar/reminders/resync', () => ({
  resyncAzkarReminders: jest.fn(() => Promise.resolve(null)),
}));

const MAKKAH = { lat: 21.4225, lng: 39.8262 };
// Noon, 6 Feb 2027: the first Taraweeh night is the next evening.
const NOW = new Date(2027, 1, 6, 12, 0, 0, 0);

const SEASONAL_KEYS = {
  taraweeh: storageKeys.salah.bellTaraweeh,
  zakatFitr: storageKeys.salah.bellZakatFitr,
  eid: storageKeys.salah.bellEid,
  lastThird: storageKeys.salah.bellLastThird,
} as const;

type Pending = {
  identifier: string;
  content: { data?: Record<string, unknown>; sound?: unknown; title?: string; body?: string };
  trigger: unknown;
};
let pending: Pending[] = [];
let sequence = 0;

/** The seasonal reminders in the pending list. */
const seasonalPending = () => pending.filter((request) => request.content.data?.kind === 'seasonal');
const prayerKindPending = () => pending.filter((request) => request.content.data?.route === '/salah' && request.content.data?.kind !== 'renew' && request.content.data?.kind !== 'seasonal');

function setSeasonal(...names: (keyof typeof SEASONAL_KEYS)[]) {
  for (const name of Object.keys(SEASONAL_KEYS) as (keyof typeof SEASONAL_KEYS)[]) {
    storage.set(SEASONAL_KEYS[name], names.includes(name));
  }
}

describe('seasonal reminders in the prayer sync (ADR 0150)', () => {
  beforeEach(async () => {
    storage.clearAll();
    jest.clearAllMocks();
    await i18n.changeLanguage('ar');
    storage.set(storageKeys.salah.countryCode, 'SA');
    pending = [];
    sequence = 0;
    jest.mocked(getCoordinates).mockResolvedValue(MAKKAH);
    jest.mocked(Notifications.scheduleNotificationAsync).mockImplementation((request) => {
      sequence += 1;
      const identifier = `seasonal-${sequence}`;
      pending.push({ identifier, content: request.content as Pending['content'], trigger: request.trigger });
      return Promise.resolve(identifier);
    });
    jest.mocked(Notifications.cancelScheduledNotificationAsync).mockImplementation((identifier) => {
      pending = pending.filter((request) => request.identifier !== identifier);
      return Promise.resolve();
    });
    jest.mocked(Notifications.getAllScheduledNotificationsAsync).mockImplementation(() => Promise.resolve(pending as never));
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => {
    setHijriAdjustDays(0);
  });

  it('every seasonal bell is off until the user turns it on: a fresh install schedules none', () => {
    expect(enabledSeasonal()).toEqual([]);
  });

  it('with every seasonal bell off, the pending set has no seasonal fire and the prayers are unchanged', async () => {
    storage.set(storageKeys.salah.bellFajr, true);
    await syncPrayerNotifications({ now: NOW, coords: MAKKAH });

    expect(seasonalPending()).toHaveLength(0);
    expect(prayerKindPending()).toHaveLength(8);
  });

  it('schedules the last third with the system sound on the prayer channel, never an adhan voice', async () => {
    setSeasonal('lastThird');
    await syncPrayerNotifications({ now: NOW, coords: MAKKAH });

    expect(seasonalPending()).toHaveLength(3);
    for (const request of seasonalPending()) {
      expect(request.content.sound).toBe('default');
      expect(request.trigger).toMatchObject({ type: 'date' });
      expect(JSON.stringify(request.content)).not.toContain('allahu_akbar');
    }
  });

  it('on Android the seasonal fires use the system-sound prayer channel, not an adhan channel', async () => {
    const restore = jest.replaceProperty(Platform, 'OS', 'android');
    try {
      setSeasonal('lastThird', 'taraweeh');
      await syncPrayerNotifications({ now: NOW, coords: MAKKAH });

      expect(seasonalPending().length).toBeGreaterThan(0);
      for (const request of seasonalPending()) {
        expect(request.trigger).toMatchObject({ channelId: NOTIFICATION_CHANNELS.prayer, delivery: 'alarmClock' });
      }
      expect(Notifications.setNotificationChannelAsync).toHaveBeenCalledWith(NOTIFICATION_CHANNELS.prayer, expect.anything());
      const adhanChannels = jest.mocked(Notifications.setNotificationChannelAsync).mock.calls.filter(([id]) => id.startsWith('prayer_adhan'));
      expect(adhanChannels).toHaveLength(0);
    } finally {
      restore.restore();
    }
  });

  it('only Tahajjud on still schedules: no prayer is on, so the seasonal fires run alone', async () => {
    setSeasonal('lastThird');
    await syncPrayerNotifications({ now: NOW, coords: MAKKAH });

    expect(prayerKindPending()).toHaveLength(0);
    expect(seasonalPending().length).toBeGreaterThan(0);
  });

  it('syncing twice never doubles a seasonal fire', async () => {
    setSeasonal('lastThird', 'taraweeh', 'zakatFitr', 'eid');
    await syncPrayerNotifications({ now: NOW, coords: MAKKAH });
    const first = seasonalPending().length;
    await syncPrayerNotifications({ now: NOW, coords: MAKKAH });

    expect(first).toBeGreaterThan(0);
    expect(seasonalPending()).toHaveLength(first);
  });

  it('Taraweeh is a rolling window of 3 nights in Ramadan, one fire 15 minutes after Isha', async () => {
    setSeasonal('taraweeh');
    await syncPrayerNotifications({ now: NOW, coords: MAKKAH });

    expect(seasonalPending()).toHaveLength(3);
  });

  it('Zakat al-Fitr and the Eid prayer take one fire each', async () => {
    setSeasonal('zakatFitr', 'eid');
    await syncPrayerNotifications({ now: NOW, coords: MAKKAH });

    expect(seasonalPending().filter((request) => request.content.data?.kind === 'seasonal')).toHaveLength(2);
  });

  it('when permission is refused the seasonal bell stays off and nothing is scheduled', async () => {
    jest.mocked(Notifications.getPermissionsAsync).mockResolvedValueOnce({ granted: false } as never);
    jest.mocked(Notifications.requestPermissionsAsync).mockResolvedValueOnce({ granted: false } as never);

    await expect(setPrayerBell('lastThird', true, NOW)).resolves.toBe(false);

    expect(storage.getBoolean(storageKeys.salah.bellLastThird)).toBeUndefined();
    expect(seasonalPending()).toHaveLength(0);
  });

  it('turning a seasonal bell on re-plans Azkar before the prayer schedule (frees iOS slots first)', async () => {
    await setPrayerBell('eid', true, NOW);

    const azkar = jest.mocked(resyncAzkarReminders).mock.invocationCallOrder[0] ?? Number.POSITIVE_INFINITY;
    const firstSchedule = jest.mocked(Notifications.scheduleNotificationAsync).mock.invocationCallOrder[0] ?? Number.POSITIVE_INFINITY;
    expect(azkar).toBeLessThan(firstSchedule);
  });

  it('turning a seasonal bell off re-plans the prayer schedule before Azkar (hands its slots back)', async () => {
    await setPrayerBell('eid', true, NOW);
    jest.mocked(resyncAzkarReminders).mockClear();
    jest.mocked(Notifications.cancelScheduledNotificationAsync).mockClear();

    await setPrayerBell('eid', false, NOW);

    const cancel = jest.mocked(Notifications.cancelScheduledNotificationAsync).mock.invocationCallOrder[0] ?? 0;
    const azkar = jest.mocked(resyncAzkarReminders).mock.invocationCallOrder[0] ?? 0;
    expect(cancel).toBeLessThan(azkar);
    expect(seasonalPending()).toHaveLength(0);
  });

  it('a prayer bell does not touch Azkar', async () => {
    await setPrayerBell('fajr', true, NOW);

    expect(resyncAzkarReminders).not.toHaveBeenCalled();
  });

  it('the renew reminder runs out with the last third: a day before its last fire, when no prayer is on', async () => {
    setSeasonal('lastThird');
    await syncPrayerNotifications({ now: NOW, coords: MAKKAH });

    const lastFire = Math.max(...seasonalPending().map((request) => (request.trigger as { date: Date }).date.getTime()));
    const renews = pending.filter((request) => request.content.data?.kind === 'renew');
    expect(renews).toHaveLength(1);
    expect(renews[0]?.trigger).toEqual({ type: 'date', date: new Date(lastFire - 24 * 60 * 60 * 1000) });
  });

  it('Taraweeh runs the renew reminder out only while Ramadan goes on after its last fire', async () => {
    setSeasonal('taraweeh');
    await syncPrayerNotifications({ now: NOW, coords: MAKKAH });

    // The three nights of the window end on 9 Feb, and Ramadan runs to 8 Mar: more nights follow.
    const lastFire = Math.max(...seasonalPending().map((request) => (request.trigger as { date: Date }).date.getTime()));
    const renews = pending.filter((request) => request.content.data?.kind === 'renew');
    expect(renews[0]?.trigger).toEqual({ type: 'date', date: new Date(lastFire - 24 * 60 * 60 * 1000) });
  });

  it('Zakat and Eid never run the renew reminder out: with only them on, no renew is scheduled', async () => {
    setSeasonal('zakatFitr', 'eid');
    await syncPrayerNotifications({ now: NOW, coords: MAKKAH });

    expect(pending.filter((request) => request.content.data?.kind === 'renew')).toHaveLength(0);
  });

  it('a Hijri adjustment change re-plans the seasonal fires (the settings record moved)', async () => {
    setSeasonal('lastThird');
    await resyncPrayerNotifications(NOW);

    setHijriAdjustDays(1);

    await expect(resyncPrayerNotificationsIfNeeded(NOW)).resolves.toBe(true);
  });

  it('a seasonal bell alone still asks for the location, so its fires have coordinates', async () => {
    setSeasonal('eid');
    await resyncPrayerNotifications(NOW);

    expect(getCoordinates).toHaveBeenCalled();
    expect(seasonalPending().length).toBeGreaterThan(0);
  });

  describe('seasonalNotificationContent', () => {
    const start = new Date(2027, 2, 9, 6, 25, 0, 0);

    it('takes the row name and detail for Taraweeh and Zakat al-Fitr', () => {
      expect(seasonalNotificationContent({ key: 'taraweeh', date: start })).toMatchObject({
        title: 'صلاة التراويح',
        body: 'بعد العشاء حتى الفجر',
        data: { route: '/salah', kind: 'seasonal' },
        sound: 'default',
      });
      expect(seasonalNotificationContent({ key: 'zakatFitr', date: start }).title).toBe('زكاة الفطر');
    });

    it('titles the last third as it begins, with the row detail', () => {
      expect(seasonalNotificationContent({ key: 'lastThird', date: start })).toMatchObject({
        title: 'بدأ الثلث الأخير من الليل',
        body: 'قيام الليل والتهجد',
      });
    });

    it('names the Eid and gives its time, with the mosque-first line', () => {
      const content = seasonalNotificationContent({ key: 'eid', date: start, eid: { name: 'fitr', start } });

      expect(content.title).toBe('صلاة عيد الفطر');
      expect(content.body).toContain(formatPrayerTime(start));
      expect(content.body).toContain('مسجدك');
    });

    it('is in English when the reader has chosen English', async () => {
      await i18n.changeLanguage('en');
      const content = seasonalNotificationContent({ key: 'eid', date: start, eid: { name: 'adha', start } });

      expect(content.title).toBe('Eid al-Adha prayer');
      expect(content.body).toContain(formatPrayerTime(start));
      expect(content.body).toContain('Its time begins');
    });
  });

  it('removes every seasonal fire when the bells go off, and the renew with them', async () => {
    setSeasonal('lastThird');
    await syncPrayerNotifications({ now: NOW, coords: MAKKAH });
    setSeasonal();
    await syncPrayerNotifications({ now: NOW, coords: MAKKAH });

    expect(seasonalPending()).toHaveLength(0);
    expect(pending.filter((request) => request.content.data?.kind === 'renew')).toHaveLength(0);
  });
});
