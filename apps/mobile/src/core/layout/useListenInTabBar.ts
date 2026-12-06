import type { Href } from 'expo-router';

import { useFiqhStatusStore } from '@/features/fiqh/status/store';

import { useTabRail } from './useTabRail';

/**
 * Whether الاستماع is a tab. Listen leaves the bottom bar whenever the fiqh circle shows: the native circle (compact iOS
 * 26.1+, ADR 0107) or the floating bar's accessory circle. The screen is then the root route /listen. The rail keeps all
 * five tabs, since the circle is not in the bar there.
 */
export function useListenInTabBar(): boolean {
  const rail = useTabRail();
  const fiqhShown = useFiqhStatusStore((s) => s.enabled);
  return rail || !fiqhShown;
}

/** Where الاستماع opens: its tab, or /listen while it has none. */
export function useListenHref(): Href {
  return useListenInTabBar() ? '/(main)/(listen)' : '/listen';
}
