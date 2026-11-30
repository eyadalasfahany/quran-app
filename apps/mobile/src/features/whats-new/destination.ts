import type { AnnouncementDestination } from '@quran/api-contract';
import type { Href } from 'expo-router';

import { azkarHref } from '@/features/azkar/routes';
import { DISCOVER_HREF } from '@/features/discover/open';
import { MENU_DUAS_ICON } from '@/features/duas/components/MenuDuasCard';
import { duasHref } from '@/features/duas/routes';
import { MENU_HADITH_ICON } from '@/features/hadith/components/MenuHadithCard';
import { hadithHref } from '@/features/hadith/routes';
import { MENU_ICON } from '@/features/menu/menu-icons';
import { MENU_SEERAH_ICON } from '@/features/seerah/components/SeerahMenuCard';
import { seerahHref } from '@/features/seerah/routes';
import type { IconName } from '@/shared/ui/Icon';

/**
 * The destinations that open a screen on their own (`none`, `tafsir` and `ayah` are handled apart). Typed against the
 * generated enum, so a value the API adds fails tsc here until it is mapped.
 */
export const STATIC_DESTINATIONS = {
  seerah: seerahHref.home,
  hadith: hadithHref.home,
  azkar: azkarHref.home,
  duas: duasHref.home,
  prayer_guide: '/prayer-guide' as Href,
  salah: '/salah' as Href,
  daily_goals: '/daily-goals' as Href,
  reader_settings: '/reader-settings' as Href,
  discover: DISCOVER_HREF,
} as const satisfies Record<Exclude<AnnouncementDestination, 'none' | 'tafsir' | 'ayah'>, Href>;

const VERSE_KEY = /^([1-9]\d*):[1-9]\d*$/;
const SURAH_COUNT = 114;

function isVerseKey(value: string | null): value is string {
  const match = value === null ? null : VERSE_KEY.exec(value);
  return match !== null && Number(match[1]) <= SURAH_COUNT;
}

/**
 * The screen an announcement's button opens. Null hides the button: `none`, a value from a newer server the app
 * doesn't know, or a verse destination without a valid verse key.
 */
export function announcementHref(destination: string, verseKey: string | null): Href | null {
  if (destination === 'tafsir' || destination === 'ayah') {
    return isVerseKey(verseKey) ? (`/${destination}/${verseKey}` as Href) : null;
  }
  return Object.hasOwn(STATIC_DESTINATIONS, destination)
    ? STATIC_DESTINATIONS[destination as keyof typeof STATIC_DESTINATIONS]
    : null;
}

/** A row's icon: the Menu's icon for its feature (ADR 0103, Revision 1). Typed against the generated enum. */
export const DESTINATION_ICONS = {
  none: MENU_ICON.discover,
  tafsir: MENU_ICON.mushaf,
  ayah: MENU_ICON.mushaf,
  seerah: MENU_SEERAH_ICON,
  hadith: MENU_HADITH_ICON,
  azkar: MENU_ICON.azkar,
  duas: MENU_DUAS_ICON,
  prayer_guide: MENU_ICON.prayerGuide,
  salah: MENU_ICON.salah,
  // The Menu has no goals card; the khatma check is the goals' own done mark (Home's daily progress).
  daily_goals: MENU_ICON.khatma,
  reader_settings: MENU_ICON.settings,
  discover: MENU_ICON.discover,
} as const satisfies Record<AnnouncementDestination, IconName>;

/** The icon for a destination; `none` and values from a newer server get the sparkles. */
export function announcementIcon(destination: string): IconName {
  return Object.hasOwn(DESTINATION_ICONS, destination)
    ? DESTINATION_ICONS[destination as AnnouncementDestination]
    : DESTINATION_ICONS.none;
}
