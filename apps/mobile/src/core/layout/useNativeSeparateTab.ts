import { Platform } from 'react-native';

import { nativeSeparateTab } from './native-separate-tab';
import { useWidthClass } from './useWindowClass';

/**
 * Whether the native bar draws the fiqh tab as its own circle on this window (ADR 0107). Only a compact width (a phone)
 * gets the native circle. A medium or expanded window (a portrait iPad, a tablet) uses the floating bar or the rail,
 * which draw the circle as an accessory (developer, 6 Dec 2026: the circle was missing on iPad). The decision follows the
 * window size, never the device model.
 *
 * `useWidthClass()` runs on every render, so the hook order never depends on the window size.
 */
export function useNativeSeparateTab(): 'search' | 'prominent' | null {
  const widthClass = useWidthClass();
  return widthClass === 'compact' ? nativeSeparateTab(Platform.OS, Platform.Version) : null;
}
