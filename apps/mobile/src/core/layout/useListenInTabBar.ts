import type { Href } from 'expo-router';

import { useTabRail } from './useTabRail';

/**
 * Whether الاستماع is a tab. The fiqh circle always shows (ADR 0116, decision 4), so Listen leaves the bottom bar whenever
 * the bar is not a rail: the circle is then the native one (compact iOS 26.1+, ADR 0107) or the floating bar's accessory.
 * The screen is then the root route /listen. The rail keeps all five tabs, since the circle is not in the bar there.
 */
export function useListenInTabBar(): boolean {
  return useTabRail();
}

/** Where الاستماع opens: its tab, or /listen while it has none. */
export function useListenHref(): Href {
  return useListenInTabBar() ? '/(main)/(listen)' : '/listen';
}
