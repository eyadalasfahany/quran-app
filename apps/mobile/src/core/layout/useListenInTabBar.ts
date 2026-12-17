import type { Href } from 'expo-router';

// import { useNativeSeparateTab } from './useNativeSeparateTab';
// import { useTabRail } from './useTabRail';

/**
 * Whether الاستماع is a tab (ADR 0116, decision 10). It stays in the bar beside the fiqh circle, except on the native bar
 * that draws the circle as its own circle (compact iOS 26.1+, `useNativeSeparateTab`): iOS may move a sixth tab into
 * «More» there, so Listen leaves that bar and opens the root route /listen. The rail always keeps all five tabs.
 * Both hooks run on every render, so the hook order never depends on the window.
 */
export function useListenInTabBar(): boolean {
  // Listen is out of the tab bar for now (developer, 17 Dec 2026); it still opens at /listen. Restore to bring it back:
  // const rail = useTabRail();
  // const separateTab = useNativeSeparateTab();
  // return rail || separateTab === null;
  return false;
}

/** Where الاستماع opens: its tab, or /listen while it has none. */
export function useListenHref(): Href {
  return useListenInTabBar() ? '/(main)/(listen)' : '/listen';
}
