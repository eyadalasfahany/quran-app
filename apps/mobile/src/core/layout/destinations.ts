import type { Href } from 'expo-router';
import type { SFSymbol } from 'expo-symbols';

import type { IconName } from '@/shared/ui/Icon';

export type DestinationLabel = 'tabs.home' | 'tabs.mushaf' | 'tabs.listen' | 'tabs.myQuran' | 'tabs.salah' | 'tabs.menu';

export type Destination = {
  name: '(home)' | '(mushaf)' | '(listen)' | '(my-quran)' | '(salah)' | '(menu)';
  href: Href;
  label: DestinationLabel;
  symbol: SFSymbol;
  /** The filled symbol the selected tab draws (ADR 0141). Headphones has no filled SF Symbol, so it stays as it is. */
  selectedSymbol: SFSymbol;
  androidIcon: 'home' | 'menu_book' | 'headphones' | 'bookmark' | 'account_circle' | 'mosque' | 'grid_view';
  testID: 'home' | 'mushaf' | 'listen' | 'my-quran' | 'salah' | 'menu';
};

// Full group paths: every tab's index is `/`, so typed routes need the group to tell them apart.
// Every destination the app has, the tabs and the Salah route the menu opens (ADR 0032).
export const destinations = [
  {
    name: '(home)',
    href: '/(main)/(home)',
    label: 'tabs.home',
    symbol: 'house',
    selectedSymbol: 'house.fill',
    androidIcon: 'home',
    testID: 'home',
  },
  {
    name: '(mushaf)',
    href: '/(main)/(mushaf)',
    label: 'tabs.mushaf',
    symbol: 'book',
    selectedSymbol: 'book.fill',
    androidIcon: 'menu_book',
    testID: 'mushaf',
  },
  {
    name: '(my-quran)',
    href: '/(main)/(my-quran)',
    label: 'tabs.myQuran',
    symbol: 'person.crop.circle',
    selectedSymbol: 'person.crop.circle.fill',
    androidIcon: 'account_circle',
    testID: 'my-quran',
  },
  {
    name: '(listen)',
    href: '/(main)/(listen)',
    label: 'tabs.listen',
    symbol: 'headphones',
    selectedSymbol: 'headphones',
    androidIcon: 'headphones',
    testID: 'listen',
  },
  {
    // Not /(main)/(salah): that route has no tab item, so the native tabs render it blank. It is reached at /salah,
    // a root stack route outside the tabs (app/salah/index.tsx), from the menu card (ADR 0032).
    name: '(salah)',
    href: '/salah',
    label: 'tabs.salah',
    symbol: 'moon.stars',
    selectedSymbol: 'moon.stars.fill',
    androidIcon: 'mosque',
    testID: 'salah',
  },
  {
    name: '(menu)',
    href: '/(main)/(menu)',
    label: 'tabs.menu',
    symbol: 'square.grid.2x2',
    selectedSymbol: 'square.grid.2x2.fill',
    androidIcon: 'grid_view',
    testID: 'menu',
  },
] as const satisfies readonly Destination[];

// The AI circle beside the bar (ADR 0141): one icon both platforms draw, filled on Android (`androidFilled`).
export const FIQH_ICON = { ios: 'sparkles', android: 'auto_awesome', androidFilled: true } as const satisfies IconName;

type DestinationName = Destination['name'];

function destinationNamed(name: DestinationName): Destination {
  const destination = destinations.find((item) => item.name === name);
  if (destination === undefined) {
    throw new Error(`Unknown destination ${name}`);
  }
  return destination;
}

// The five tabs, in the order the tab bar draws them (first is rightmost in RTL). مصحفي sits in the middle
// (screens/). The الصلاة tab gave its place to القائمة (ADR 0032); its route stays registered.
const tabOrder: readonly DestinationName[] = ['(home)', '(mushaf)', '(my-quran)', '(listen)', '(menu)'];
export const tabDestinations: Destination[] = tabOrder.map(destinationNamed);
