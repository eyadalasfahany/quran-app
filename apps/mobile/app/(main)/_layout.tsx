import { NativeTabs } from 'expo-router/native-tabs';
import { TabList, Tabs, TabSlot, TabTrigger } from 'expo-router/ui';
import { useTranslation } from 'react-i18next';
import { Platform } from 'react-native';

import { FloatingTab } from '@/core/layout/FloatingTab';
import {
  tabDestinations,
  MainShell,
  nativeSeparateTab,
  tabBarMode,
  useListenInTabBar,
  useTabBarHiddenOnScroll,
  useTabBarStyle,
  useTabRail,
} from '@/core/layout';
import { FloatingTabAccessory, FloatingTabBar } from '@/shared/ui';
import { useFiqhStatusRefresh } from '@/features/fiqh/status/use-fiqh-status-refresh';
import { useFiqhStatusStore } from '@/features/fiqh/status/store';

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
 * On iOS 26.1–26.x and 27+, when the fiqh tab is on, the native bar uses a separate circle for the fiqh tab. The Listen tab
 * is hidden from the bar and moves to a root /listen route (developer, 6 Dec 2026, ADR 0107).
 */
export default function MainLayout() {
  const { t } = useTranslation();
  const tabBar = useTabBarStyle();
  const rail = useTabRail();
  const tabBarScrollHidden = useTabBarHiddenOnScroll();
  useFiqhStatusRefresh();
  // The fiqh tab shows when the API says the assistant is on (ADR 0107). When off, its route stays registered, hidden.
  const fiqhShown = useFiqhStatusStore((s) => s.enabled);
  const separateTab = nativeSeparateTab(Platform.OS, Platform.Version);
  const listenInBar = useListenInTabBar();
  // Without a native separate circle (iOS before 26.1), iOS draws the floating bar with the circle beside it.
  const headless = tabBarMode(Platform.OS, rail, fiqhShown && separateTab === null) === 'headless';

  return (
    <MainShell>
      {headless ? (
        <Tabs>
          <TabSlot />
          <TabList asChild>
            <FloatingTabBar
              accessory={
                fiqhShown ? (
                  <TabTrigger asChild name="(fiqh)" href="/(main)/(fiqh)">
                    <FloatingTabAccessory icon={FIQH_ICON} label={t('fiqh.tabLabel')} testID="fiqh-tab" />
                  </TabTrigger>
                ) : undefined
              }
              label={t('nav.main')}
            >
              {tabDestinations.map((item) => (
                <TabTrigger asChild key={item.name} name={item.name} href={item.href}>
                  <FloatingTab
                    icon={{ ios: item.symbol, android: item.androidIcon }}
                    label={t(item.label)}
                    testID={item.testID}
                  />
                </TabTrigger>
              ))}
              {/* الصلاة has no tab item (ADR 0032), but its route stays registered: the menu opens it. It renders nothing. */}
              <TabTrigger asChild name="(salah)" href="/(main)/(salah)" />
              {fiqhShown ? null : <TabTrigger asChild name="(fiqh)" href="/(main)/(fiqh)" />}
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
          {fiqhShown && separateTab !== null ? (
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
