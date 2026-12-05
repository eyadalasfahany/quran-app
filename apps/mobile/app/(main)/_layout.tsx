import { NativeTabs } from 'expo-router/native-tabs';
import { TabList, Tabs, TabSlot, TabTrigger } from 'expo-router/ui';
import { useTranslation } from 'react-i18next';
import { Platform } from 'react-native';

import { isFiqhPreviewEnabled } from '@/core/dev/fiqh-preview';
import { FloatingTab } from '@/core/layout/FloatingTab';
import {
  tabDestinations,
  MainShell,
  tabBarMode,
  useTabBarHiddenOnScroll,
  useTabBarStyle,
  useTabRail,
} from '@/core/layout';
import { FloatingTabAccessory, FloatingTabBar } from '@/shared/ui';

// The fiqh preview's tab icon, both platforms (ADR 0106). The SF name and the Material name are checked in expo-symbols.
const FIQH_ICON = { ios: 'text.bubble', android: 'chat' } as const;

export const unstable_settings = {
  anchor: '(home)',
};

/**
 * The five tabs. A phone (compact or medium, tall) keeps the native tabs on iOS and the floating bar on Android (ADR 0033).
 * A short window (a landscape phone) and an expanded window (a tablet) show the same destinations as a vertical rail on
 * both platforms (ADR 0036; ADR 0051 as amended 2 Nov 2026). The headless navigator is the one the rail and the Android bar
 * use, so the route, the open tab and its stack carry over when the window changes shape. Only the native-versus-headless
 * choice depends on the platform, and only on a phone.
 */
export default function MainLayout() {
  const { t } = useTranslation();
  const tabBar = useTabBarStyle();
  const rail = useTabRail();
  const headless = tabBarMode(Platform.OS, rail) === 'headless';
  const tabBarScrollHidden = useTabBarHiddenOnScroll();
  // The fiqh preview is a development-build-only tab (ADR 0106). When off, its route stays registered, hidden.
  const fiqhShown = isFiqhPreviewEnabled();

  return (
    <MainShell>
      {headless ? (
        // The floating bar on Android, the vertical rail in a short or expanded window on either platform (ADR 0033, ADR 0036).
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
            <NativeTabs.Trigger key={item.name} name={item.name}>
              <NativeTabs.Trigger.Label>{t(item.label)}</NativeTabs.Trigger.Label>
              <NativeTabs.Trigger.Icon md={item.androidIcon} sf={item.symbol} />
            </NativeTabs.Trigger>
          ))}
          {/* الصلاة has no tab item (ADR 0032), but its route stays registered: the menu opens it. */}
          {fiqhShown ? (
            // Prominent: the iOS 26 bar gives it its own glass at the trailing end (ADR 0106, developer 5 Dec 2026).
            <NativeTabs.Trigger name="(fiqh)" prominent>
              <NativeTabs.Trigger.Label>{t('fiqh.tab')}</NativeTabs.Trigger.Label>
              <NativeTabs.Trigger.Icon md={FIQH_ICON.android} sf={FIQH_ICON.ios} />
            </NativeTabs.Trigger>
          ) : (
            <NativeTabs.Trigger hidden name="(fiqh)" />
          )}
          <NativeTabs.Trigger hidden name="(salah)" />
        </NativeTabs>
      )}
    </MainShell>
  );
}
