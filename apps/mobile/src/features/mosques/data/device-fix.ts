import * as Location from 'expo-location';

export type DeviceFix = { lat: number; lng: number };

export type DeviceFixResult = { kind: 'ready'; fix: DeviceFix } | { kind: 'denied' } | { kind: 'unavailable' };

const FIX_TIMEOUT_MS = 10_000;
/** An older position may be from another city. */
const LAST_KNOWN_MAX_AGE_MS = 5 * 60_000;

/**
 * The phone's own position for the mosque map. The prayer screen's manual city is not used.
 * `ask` shows the system's permission question when it is still open; a quiet re-read passes false.
 * `denied` means the reader refused permission. `unavailable` means permission is on but the phone has no position yet.
 */
export async function readDeviceFix({ ask = true }: { ask?: boolean } = {}): Promise<DeviceFixResult> {
  try {
    const current = await Location.getForegroundPermissionsAsync();
    const status =
      current.status === Location.PermissionStatus.GRANTED || !ask
        ? current.status
        : (await Location.requestForegroundPermissionsAsync()).status;
    if (status !== Location.PermissionStatus.GRANTED) {
      return { kind: 'denied' };
    }
    const last = await Location.getLastKnownPositionAsync({ maxAge: LAST_KNOWN_MAX_AGE_MS });
    if (last) {
      return { kind: 'ready', fix: { lat: last.coords.latitude, lng: last.coords.longitude } };
    }
    const position = await readLiveFix(ask);
    return position
      ? { kind: 'ready', fix: { lat: position.coords.latitude, lng: position.coords.longitude } }
      : { kind: 'unavailable' };
  } catch {
    return { kind: 'unavailable' };
  }
}

/** One position. A one-shot read often fails on the simulator with "location unknown"; the watch takes the next update. */
async function readLiveFix(ask: boolean): Promise<Location.LocationObject | null> {
  try {
    // Android may offer to turn on location accuracy: once, and never on a quiet re-read.
    // The one-shot read has no time limit of its own and can wait forever indoors.
    let timer: ReturnType<typeof setTimeout> | undefined;
    const current = await Promise.race([
      Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced, mayShowUserSettingsDialog: ask }),
      new Promise<null>((resolve) => {
        timer = setTimeout(() => resolve(null), FIX_TIMEOUT_MS);
      }),
    ]).finally(() => clearTimeout(timer));
    if (current) {
      return current;
    }
  } catch {
    // Fall through to a watch. Core Location reports kCLErrorDomain code 0 when it has no fix yet.
  }
  return watchOneFix();
}

function watchOneFix(): Promise<Location.LocationObject | null> {
  return new Promise((resolve) => {
    let settled = false;
    let subscription: Location.LocationSubscription | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const finish = (position: Location.LocationObject | null) => {
      if (settled) {
        return;
      }
      settled = true;
      if (timer) {
        clearTimeout(timer);
      }
      subscription?.remove();
      resolve(position);
    };
    timer = setTimeout(() => finish(null), FIX_TIMEOUT_MS);
    try {
      Location.watchPositionAsync({ accuracy: Location.Accuracy.Balanced, distanceInterval: 0, mayShowUserSettingsDialog: false, timeInterval: 1000 }, (position) =>
        finish(position),
      )
        .then((value) => {
          subscription = value;
          // The position or the timeout came first: stop here, or the phone's location keeps running.
          if (settled) {
            value.remove();
          }
        })
        .catch(() => finish(null));
    } catch {
      finish(null);
    }
  });
}
