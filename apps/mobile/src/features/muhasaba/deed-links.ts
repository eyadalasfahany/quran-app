import type { Href } from 'expo-router';

import { azkarHref } from '@/features/azkar/routes';
import { duasHref } from '@/features/duas/routes';

import { duaToRead, EVERYDAY_DUAS } from './data/known';

const SESSIONS: Readonly<Record<string, string>> = {
  'waking-dhikr': 'after_waking',
  'morning-dhikr': 'morning',
  'evening-dhikr': 'evening',
  'sleeping-dhikr': 'before_sleep',
  'post-fajr-dhikr': 'after_prayer',
  'post-dhuhr-dhikr': 'after_prayer',
  'post-asr-dhikr': 'after_prayer',
  'post-maghrib-dhikr': 'after_prayer',
  'post-isha-dhikr': 'after_prayer',
};

/** Where a deed that the app holds is read or said, or null. `verb` is the link's word: «ابدأ» or «اقرأ». */
export function deedLink(
  item: string,
  totals: ReadonlyMap<string, number>,
  available: { azkar: boolean; duas: boolean },
): { href: Href; verb: 'start' | 'read' } | null {
  const session = SESSIONS[item];
  if (session !== undefined) {
    return available.azkar ? { href: azkarHref.read(session), verb: 'start' } : null;
  }
  if (item === 'surat-al-kahf') {
    return { href: '/read/18:1' as Href, verb: 'read' };
  }
  if (item === 'prayer-on-prophet') {
    return { href: '/sibha' as Href, verb: 'start' };
  }
  const dua = available.duas ? duaToRead(item, totals) : null;
  return dua === null ? null : { href: duasHref.sourcedDetail(dua), verb: 'read' };
}

/** Which line says where an automatic tick came from (a key under `muhasaba`). */
export function autoNote(item: string): 'autoAzkar' | 'autoReading' | 'autoDuas' | 'autoSibha' {
  if (SESSIONS[item] !== undefined) {
    return 'autoAzkar';
  }
  if (EVERYDAY_DUAS[item] !== undefined) {
    return 'autoDuas';
  }
  return item === 'prayer-on-prophet' ? 'autoSibha' : 'autoReading';
}
