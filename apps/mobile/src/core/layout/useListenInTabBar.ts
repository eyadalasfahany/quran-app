import type { Href } from 'expo-router';
import { Platform } from 'react-native';

import { useFiqhStatusStore } from '@/features/fiqh/status/store';

import { nativeSeparateTab } from './native-separate-tab';
import { useTabRail } from './useTabRail';

/**
 * Whether الاستماع is a tab. The native iOS bar drops it while it shows the system's fiqh circle (five items at most,
 * ADR 0107); the screen is then the root route /listen. The rail and the floating bar keep all five tabs.
 */
export function useListenInTabBar(): boolean {
  const rail = useTabRail();
  const fiqhShown = useFiqhStatusStore((s) => s.enabled);
  return rail || !fiqhShown || nativeSeparateTab(Platform.OS, Platform.Version) === null;
}

/** Where الاستماع opens: its tab, or /listen while it has none. */
export function useListenHref(): Href {
  return useListenInTabBar() ? '/(main)/(listen)' : '/listen';
}
