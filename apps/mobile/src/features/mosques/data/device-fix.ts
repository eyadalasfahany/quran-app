import * as Location from 'expo-location';

export type DeviceFix = { lat: number; lng: number };

export type DeviceFixResult = { kind: 'ready'; fix: DeviceFix } | { kind: 'denied' } | { kind: 'unavailable' };

const FIX_TIMEOUT_MS = 12_000;

/**
 * The phone's own position for the mosque map. The prayer screen's manual city is not used.
 * `denied` means the reader refused permission. `unavailable` means permission is on but the phone has no position yet.
 */
export async function readDeviceFix(): Promise<DeviceFixResult> {
  try {
    const current = await Location.getForegroundPermissionsAsync();
    const status =
      current.status === Location.PermissionStatus.GRANTED
        ? current.status
        : (await Location.requestForegroundPermissionsAsync()).status;
    if (status !== Location.PermissionStatus.GRANTED) {
      return { kind: 'denied' };
    }
    const last = await Location.getLastKnownPositionAsync();
    if (last) {
      return { kind: 'ready', fix: { lat: last.coords.latitude, lng: last.coords.longitude } };
    }
    const position = await readLiveFix();
    return position
      ? { kind: 'ready', fix: { lat: position.coords.latitude, lng: position.coords.longitude } }
      : { kind: 'unavailable' };
  } catch {
    return { kind: 'unavailable' };
  }
}

/** One position. A one-shot read often fails on the simulator with "location unknown"; the watch takes the next update. */
async function readLiveFix(): Promise<Location.LocationObject | null> {
  try {
    const current = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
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
      Location.watchPositionAsync({ accuracy: Location.Accuracy.Balanced, distanceInterval: 0, timeInterval: 1000 }, (position) =>
        finish(position),
      )
        .then((value) => {
          subscription = value;
        })
        .catch(() => finish(null));
    } catch {
      finish(null);
    }
  });
}
