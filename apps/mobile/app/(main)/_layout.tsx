import { NativeTabs } from 'expo-router/native-tabs';
import { TabList, Tabs, TabSlot, TabTrigger } from 'expo-router/ui';
import { useTranslation } from 'react-i18next';
import { Platform } from 'react-native';

import { FloatingTab } from '@/core/layout/FloatingTab';
import {
  tabDestinations,
  MainShell,
  tabBarMode,
  useListenInTabBar,
  useNativeSeparateTab,
  useTabBarHiddenOnScroll,
  useTabBarStyle,
  useTabRail,
} from '@/core/layout';
import { FloatingTabAccessory, FloatingTabBar } from '@/shared/ui';
import { useFiqhStatusRefresh } from '@/features/fiqh/status/use-fiqh-status-refresh';

// The fiqh tab icon, both platforms (ADR 0107). The SF name and the Material name are checked in expo-symbols.
const FIQH_ICON = { ios: 'text.bubble', android: 'chat' } as const;

export const unstable_settings = {
  anchor: '(home)',
};

/**
 * The five tabs. A phone (compact or medium, tall) keeps the native tabs on iOS and the floating bar on Android (ADR 0033).
 * A short window (a landscape phone) and an expanded window (a tablet) show the same destinations as a vertical rail on
 * both platforms (ADR 0036; ADR 0051 as amended 2 Nov 2026). The headless navigator is the one the rail and the Android bar
 * use, so the route, the open tab and its stack carry over when the window changes shape.
 *
 * The fiqh circle always shows (ADR 0116, decision 4): on compact iOS 26.1–26.x and 27+ windows the native bar draws it as a
 * separate circle (`useNativeSeparateTab`). Elsewhere (older iOS, Android, medium and expanded windows) the floating bar or
 * the rail draws the circle as an accessory. Listen stays in the bar beside the circle (ADR 0116, decision 10), except on
 * the native separate-circle bar, where it moves to the root /listen route (`useListenInTabBar`).
 */
export default function MainLayout() {
  const { t } = useTranslation();
  const tabBar = useTabBarStyle();
  const rail = useTabRail();
  const tabBarScrollHidden = useTabBarHiddenOnScroll();
  // The store still drives the fiqh screen's state (ADR 0116).
  useFiqhStatusRefresh();
  const separateTab = useNativeSeparateTab();
  const listenInBar = useListenInTabBar();
  // Without a native separate circle (iOS before 26.1, or a medium or expanded window), the floating bar draws the circle.
  const headless = tabBarMode(Platform.OS, rail, separateTab === null) === 'headless';

  return (
    <MainShell>
      {headless ? (
        <Tabs>
          <TabSlot />
          <TabList asChild>
            <FloatingTabBar
              accessory={
                <TabTrigger asChild name="(fiqh)" href="/(main)/(fiqh)">
                  <FloatingTabAccessory icon={FIQH_ICON} label={t('fiqh.tabLabel')} testID="fiqh-tab" />
                </TabTrigger>
              }
              label={t('nav.main')}
            >
              {tabDestinations.map((item) =>
                item.name === '(listen)' && !listenInBar ? (
                  // Listen has left the bar (the circle shows, see /listen). Its route stays registered; it renders nothing.
                  <TabTrigger asChild key={item.name} name={item.name} href={item.href} />
                ) : (
                  <TabTrigger asChild key={item.name} name={item.name} href={item.href}>
                    <FloatingTab
                      icon={{ ios: item.symbol, android: item.androidIcon }}
                      label={t(item.label)}
                      testID={item.testID}
                    />
                  </TabTrigger>
                )
              )}
              {/* الصلاة has no tab item (ADR 0032), but its route stays registered: the menu opens it. It renders nothing. */}
              <TabTrigger asChild name="(salah)" href="/(main)/(salah)" />
              <TabTrigger asChild name="(fiqh)" href="/(main)/(fiqh)" />
            </FloatingTabBar>
          </TabList>
        </Tabs>
      ) : (
        <NativeTabs {...tabBar} hidden={tabBarScrollHidden}>
          {tabDestinations.map((item) => (
            <NativeTabs.Trigger
              hidden={item.name === '(listen)' && !listenInBar}
              key={item.name}
              name={item.name}
            >
              <NativeTabs.Trigger.Label>{t(item.label)}</NativeTabs.Trigger.Label>
              <NativeTabs.Trigger.Icon md={item.androidIcon} sf={item.symbol} />
            </NativeTabs.Trigger>
          ))}
          {/* الصلاة has no tab item (ADR 0032), but its route stays registered: the menu opens it. */}
          <NativeTabs.Trigger hidden name="(salah)" />
          {/* Last, so the system draws it as its own circle (iOS 26.1+: search role; 27+: prominent). */}
          {separateTab !== null ? (
            <NativeTabs.Trigger
              accessibilityLabel={t('fiqh.tabLabel')}
              name="(fiqh)"
              disableAutomaticSearchActivation={separateTab === 'search' ? true : undefined}
              prominent={separateTab === 'prominent' ? true : undefined}
              role={separateTab === 'search' ? 'search' : undefined}
              testID="fiqh-tab"
            >
              <NativeTabs.Trigger.Label>{t('fiqh.tabLabel')}</NativeTabs.Trigger.Label>
              <NativeTabs.Trigger.Icon md={FIQH_ICON.android} sf={FIQH_ICON.ios} />
            </NativeTabs.Trigger>
          ) : (
            <NativeTabs.Trigger hidden name="(fiqh)" />
          )}
        </NativeTabs>
      )}
    </MainShell>
  );
}
