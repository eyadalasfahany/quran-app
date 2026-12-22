import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import * as Location from 'expo-location';
import { getStoredLocationSource } from '../data/location';
import {
  invalidatePrayerLocation,
  loadPrayerLocation,
  peekPrayerLocation,
  reloadPrayerLocation,
  seedPrayerLocation,
  subscribePrayerLocation,
  type PrayerLocationSnapshot,
} from '../data/location-cache';
import { PrayerTimesOutput, NextPrayerName, nextPrayer, timesFor } from '../data/prayer-times';
import { bellStorageKey, getBellEnabled } from '../data/bells';
import { resyncPrayerNotifications, setPrayerBell } from '../data/notifications';
import { needsExactAlarmAccess, requestExactAlarmAccess } from '@/features/notifications/permission';
import { dateForDayKey, dayKeyOf, nextClockBoundary } from '../data/clock';
import { storage, storageKeys } from '../../../core/storage/mmkv';
import { prayerCountryCode } from '../data/country';

const subscribeCountry = (onChange: () => void) => {
  const listener = storage.addOnValueChangedListener((key) => {
    if (key === storageKeys.salah.countryCode) {
      onChange();
    }
  });
  return () => listener.remove();
};

export { useNow } from './useNow';

// A boundary timer fires a moment after the boundary, so `now` is past it when the state is recomputed.
const CLOCK_SLACK_MS = 50;

export interface PrayerLocation extends PrayerLocationSnapshot {
  /** True while the location is being read for the first time or after a refresh. */
  pending: boolean;
  /** Re-reads the location, bypassing the cache (after a permission prompt or a city choice). */
  refresh: () => Promise<void>;
}

const EMPTY_SNAPSHOT: PrayerLocationSnapshot = {
  source: 'auto',
  coords: null,
  permissionStatus: Location.PermissionStatus.UNDETERMINED,
  stale: false,
};

/**
 * The prayer location, shared by Home, Menu, Salah and Qibla. One read (permission and coordinates) serves every consumer
 * for a short time (`LOCATION_CACHE_TTL_MS`), so a mount does not repeat the GPS work. `pending` is true until the first
 * read lands, so a screen can show a loading state instead of the no-location state.
 */
export const usePrayerLocation = (): PrayerLocation => {
  // The saved last place seeds the first render (ADR 0086); the load below still runs and replaces it.
  const [snapshot, setSnapshot] = useState<PrayerLocationSnapshot | null>(() => seedPrayerLocation());
  const [pending, setPending] = useState(snapshot === null);

  const load = useCallback(async () => {
    const next = await loadPrayerLocation({ force: true });
    setSnapshot(next);
    setPending(false);
  }, []);

  useEffect(() => {
    // Reads the stored or GPS location (external systems). The result lands after the awaits, and only if still mounted.
    if (peekPrayerLocation() !== null) {
      return undefined;
    }
    let mounted = true;
    void loadPrayerLocation().then((next) => {
      if (mounted) {
        setSnapshot(next);
        setPending(false);
      }
    });
    return () => {
      mounted = false;
    };
  }, []);

  // Another consumer's refresh or load changed the shared cache: take its snapshot. A cleared cache keeps the current view.
  useEffect(
    () =>
      subscribePrayerLocation(() => {
        const next = peekPrayerLocation();
        if (next !== null) {
          setSnapshot(next);
          setPending(false);
        }
      }),
    [],
  );

  // The Qibla and Salah screens re-read after a permission prompt or a city choice, so the cache is dropped first.
  const refresh = useCallback(() => {
    invalidatePrayerLocation();
    setPending(true);
    return load();
  }, [load]);

  const snapshotRef = useRef(snapshot);
  useEffect(() => {
    snapshotRef.current = snapshot;
  });

  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  /** Re-read after Settings or when GPS had no fix; skip the full-screen locating state. */
  const refreshIfNeededOnForeground = useCallback(async () => {
    if (getStoredLocationSource() !== 'auto') {
      return;
    }
    const view = snapshotRef.current ?? peekPrayerLocation();
    const needsRead =
      peekPrayerLocation() === null ||
      view?.coords === null ||
      view?.stale === true ||
      view?.permissionStatus !== Location.PermissionStatus.GRANTED;
    if (!needsRead) {
      return;
    }
    const next = await reloadPrayerLocation({ foreground: true });
    if (mountedRef.current) {
      setSnapshot(next);
      setPending(false);
    }
  }, []);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        void refreshIfNeededOnForeground();
      }
    });
    return () => subscription.remove();
  }, [refreshIfNeededOnForeground]);

  const view = snapshot ?? { ...EMPTY_SNAPSHOT, source: getStoredLocationSource() };
  return {
    cityId: view.cityId,
    cityName: view.cityName,
    coords: view.coords,
    pending,
    permissionStatus: view.permissionStatus,
    refresh,
    source: view.source,
    stale: view.stale,
  };
};

/**
 * The day's prayer times at `coords`, memoised on the coordinates and the local day only. The ticking `now` of the
 * countdown does not recompute them: they change once a day (adhan reads only the local date).
 */
/** The country that picks the prayer method (ADR 0117); re-renders when a background geocode stores it. */
export const usePrayerCountry = (): string | undefined => useSyncExternalStore(subscribeCountry, prayerCountryCode);

export const useTodayTimes = (coords: { lat: number; lng: number } | null, now?: Date) => {
  const dayKey = dayKeyOf(now ?? new Date());
  // The method follows the country (ADR 0117); a background geocode can store it after the first render.
  const country = usePrayerCountry();
  return useMemo(
    () => (coords ? timesFor(dateForDayKey(dayKey), coords) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- country picks the method inside timesFor
    [coords, dayKey, country],
  );
};

/**
 * A clock for the prayer screen that re-renders only when the prayer state can change: at the next prayer time and at
 * local midnight. The countdown ticks on its own (NextPrayerCountdown), so the screen does not tick every second.
 */
export const usePrayerClock = (coords: { lat: number; lng: number } | null): { now: Date; times: PrayerTimesOutput | null } => {
  const [now, setNow] = useState(() => new Date());
  const times = useTodayTimes(coords, now);

  useEffect(() => {
    const boundary = nextClockBoundary(now, times);
    const delay = Math.max(0, boundary.getTime() - Date.now()) + CLOCK_SLACK_MS;
    const timer = setTimeout(() => setNow(new Date()), delay);
    return () => clearTimeout(timer);
  }, [now, times]);

  return { now, times };
};

export const useNextPrayer = (times: PrayerTimesOutput | null, coords: { lat: number; lng: number } | null, now?: Date) => {
  return useMemo(() => (times && coords ? nextPrayer(times, now ?? new Date(), coords) : null), [times, coords, now]);
};

// The Salah header's Hijri line is the shared, adjustment-aware date (ADR 0048, decision 2).
export { useHijriDate } from '../../hijri/hooks/useHijriDate';

/**
 * A prayer's reminder bell, persisted in MMKV and live: the Salah row and the Settings section share it. Turning it on
 * asks for notification permission first; a refusal leaves it off and sets `permissionDenied`, and the caller shows
 * PrayerPermissionDialog until `dismissPermissionDenied` (ADR 0030 §3). Each applied change re-plans the prayer
 * notifications.
 */
export const useBell = (name: NextPrayerName) => {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const listener = storage.addOnValueChangedListener((key) => {
        if (key === bellStorageKey(name)) {
          onChange();
        }
      });
      return () => listener.remove();
    },
    [name],
  );
  const enabled = useSyncExternalStore(subscribe, () => getBellEnabled(name));

  // Set when the system refused permission; cleared by the dialog's dismissal or by the next applied change.
  const [permissionDenied, setPermissionDenied] = useState(false);

  // Set when a turn-on is applied but exact alarms are denied (Android 14+); the caller shows ExactAlarmDialog.
  const [exactAlarmNeeded, setExactAlarmNeeded] = useState(false);

  const setEnabled = useCallback(
    async (on: boolean): Promise<boolean> => {
      const applied = await setPrayerBell(name, on);
      setPermissionDenied(!applied);
      if (applied && on) {
        // Not awaited: the bell is already on, so the tap never waits on the exact-alarm check.
        void needsExactAlarmAccess().then((needed) => {
          if (needed) {
            setExactAlarmNeeded(true);
          }
        });
      }
      return applied;
    },
    [name],
  );

  const dismissPermissionDenied = useCallback(() => setPermissionDenied(false), []);

  const dismissExactAlarm = useCallback(() => setExactAlarmNeeded(false), []);

  // Opens the system exact-alarm screen; on grant, re-plans the prayer notifications so pending ones become exact.
  // A refusal leaves the bell on, with inexact notifications.
  const grantExactAlarm = useCallback(async (): Promise<void> => {
    setExactAlarmNeeded(false);
    if (await requestExactAlarmAccess()) {
      await resyncPrayerNotifications();
    }
  }, []);

  const toggle = useCallback(() => {
    void setEnabled(!getBellEnabled(name));
  }, [name, setEnabled]);

  return {
    enabled,
    setEnabled,
    toggle,
    permissionDenied,
    dismissPermissionDenied,
    exactAlarmNeeded,
    dismissExactAlarm,
    grantExactAlarm,
  };
};
