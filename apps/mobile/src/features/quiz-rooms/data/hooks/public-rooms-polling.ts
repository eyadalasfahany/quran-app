import type { AppStateStatus } from 'react-native';

/** The public list asks again this often, only while it is on screen and the app is in front (the plan's choice). */
export const PUBLIC_ROOMS_POLL_MS = 5_000;

/** Whether the public list may ask the server now: on screen, and the app in front. */
export function isPublicRoomsLive(focused: boolean, appState: AppStateStatus): boolean {
  return focused && appState === 'active';
}

/** The app state to assume before the first change: anything but background or inactive counts as in front. */
export function startingAppState(current: AppStateStatus | string | null | undefined): AppStateStatus {
  return current === 'background' || current === 'inactive' ? current : 'active';
}
