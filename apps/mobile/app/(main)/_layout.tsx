import { NativeTabs } from 'expo-router/native-tabs';
import { TabList, Tabs, TabSlot, TabTrigger } from 'expo-router/ui';
import { useTranslation } from 'react-i18next';
import { Platform } from 'react-native';

import { FloatingTab } from '@/core/layout/FloatingTab';
import { NATIVE_ASK_AI_ICONS, NATIVE_TAB_ICONS } from '@/core/layout/native-tab-icons';
import {
  FIQH_ICON,
  tabDestinations,
  MainShell,
  tabBarMode,
  useListenInTabBar,
  useNativeSeparateTab,
  useTabBarStyle,
  useTabRail,
} from '@/core/layout';
import { useTheme } from '@/core/theme';
import { FloatingTabAccessory, FloatingTabBar } from '@/shared/ui';
import { useFiqhStatusRefresh } from '@/features/fiqh/status/use-fiqh-status-refresh';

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
  const { i18n, t } = useTranslation();
  const theme = useTheme();
  const askAiIcon = NATIVE_ASK_AI_ICONS[i18n.language === 'en' ? 'en' : 'ar'][theme.name === 'dark' ? 'dark' : 'light'];
  const tabBar = useTabBarStyle();
  const rail = useTabRail();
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
                  <FloatingTabAccessory icon={FIQH_ICON} label={t('fiqh.tabLabel')} testID="fiqh-tab" text={t('fiqh.tab')} />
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
                      selectedIcon={{ ios: item.selectedSymbol, android: item.androidIcon, androidFilled: true }}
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
        <NativeTabs {...tabBar}>
          {tabDestinations.map((item) => (
            <NativeTabs.Trigger
              hidden={item.name === '(listen)' && !listenInBar}
              key={item.name}
              name={item.name}
            >
              <NativeTabs.Trigger.Label>{t(item.label)}</NativeTabs.Trigger.Label>
              {/* The Salah route is never in this list, so its name always has an image. */}
              <NativeTabs.Trigger.Icon
                renderingMode="template"
                src={NATIVE_TAB_ICONS[item.name as keyof typeof NATIVE_TAB_ICONS]}
              />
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
              <NativeTabs.Trigger.Icon renderingMode="original" src={askAiIcon} />
            </NativeTabs.Trigger>
          ) : (
            <NativeTabs.Trigger hidden name="(fiqh)" />
          )}
        </NativeTabs>
      )}
    </MainShell>
  );
}
