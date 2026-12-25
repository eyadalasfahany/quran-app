/**
 * «المحاسبة اليومية» of Sheikh Amgad Samir (https://www.amgadsamir.com/accountability, ADR 0153): his 41 deeds, their
 * groups, weights and days, unchanged. The labels are in the locale files under `muhasaba.items`.
 */
export type MuhasabaGroup = 'friday' | 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha' | 'night' | 'quran' | 'adhkar';

/** The sections of the day, in the order they are drawn. The Friday deeds come first, on Fridays only. */
export const MUHASABA_GROUPS: readonly MuhasabaGroup[] = ['friday', 'fajr', 'dhuhr', 'asr', 'maghrib', 'isha', 'night', 'quran', 'adhkar'];

/** The groups of the choices screen: what a person can leave out together. */
export type MuhasabaChoice = 'prayers' | 'night' | 'quran' | 'fasting' | 'adhkar' | 'friday';
export const MUHASABA_CHOICES: readonly MuhasabaChoice[] = ['prayers', 'night', 'quran', 'fasting', 'adhkar', 'friday'];

export type MuhasabaItem = {
  key: string;
  group: MuhasabaGroup;
  choice: MuhasabaChoice;
  weight: number;
  /** `friday`: that day only. `notFriday`: every other day. `monThu`: the two fasting days. */
  days?: 'friday' | 'notFriday' | 'monThu';
  /** Absent from his women's table. */
  menOnly?: true;
  /** Kept in the days of the excuse. */
  excused?: true;
  /** Named differently in his women's table (`muhasaba.itemsWomen`). */
  womenLabel?: true;
};

const prayer = (group: MuhasabaGroup, key: string, extra: Partial<MuhasabaItem> = {}): MuhasabaItem => ({ key, group, choice: 'prayers', weight: 2, ...extra });
const dhikr = (group: MuhasabaGroup, key: string, extra: Partial<MuhasabaItem> = {}): MuhasabaItem => ({ key, group, choice: 'adhkar', weight: 2, ...extra });
const friday = (key: string, extra: Partial<MuhasabaItem> = {}): MuhasabaItem => ({ key, group: 'friday', choice: 'friday', weight: 1, days: 'friday', ...extra });

export const MUHASABA_ITEMS: readonly MuhasabaItem[] = [
  friday('friday-fitrah-covenant'),
  friday('friday-ghusl'),
  friday('friday-perfume'),
  friday('friday-siwak'),
  friday('friday-early-mosque', { menOnly: true }),
  friday('surat-al-kahf'),
  friday('prayer-on-prophet'),
  dhikr('fajr', 'waking-dhikr', { excused: true }),
  prayer('fajr', 'fajr-sunnah-before'),
  prayer('fajr', 'fajr', { womenLabel: true }),
  prayer('fajr', 'post-fajr-dhikr'),
  dhikr('fajr', 'morning-dhikr', { excused: true }),
  prayer('fajr', 'duha-prayer'),
  prayer('dhuhr', 'dhuhr-sunnah-before', { days: 'notFriday' }),
  prayer('dhuhr', 'dhuhr', { womenLabel: true }),
  prayer('dhuhr', 'post-dhuhr-dhikr'),
  prayer('dhuhr', 'dhuhr-sunnah-after'),
  prayer('asr', 'asr', { womenLabel: true }),
  prayer('asr', 'post-asr-dhikr'),
  dhikr('asr', 'evening-dhikr', { excused: true }),
  prayer('maghrib', 'maghrib', { womenLabel: true }),
  prayer('maghrib', 'post-maghrib-dhikr'),
  prayer('maghrib', 'maghrib-sunnah-after'),
  prayer('isha', 'isha', { womenLabel: true }),
  prayer('isha', 'post-isha-dhikr'),
  prayer('isha', 'isha-sunnah-after'),
  { key: 'night-prayer', group: 'night', choice: 'night', weight: 4 },
  { key: 'wird-night-prayer', group: 'night', choice: 'night', weight: 4 },
  { key: 'witr-prayer', group: 'night', choice: 'night', weight: 1 },
  { key: 'quran-memorization', group: 'quran', choice: 'quran', weight: 2 },
  { key: 'quran-reading', group: 'quran', choice: 'quran', weight: 2 },
  { key: 'monday-thursday-fasting', group: 'quran', choice: 'fasting', weight: 5, days: 'monThu' },
  dhikr('adhkar', 'bathroom-dhikr', { excused: true }),
  dhikr('adhkar', 'clothing-dhikr', { excused: true }),
  dhikr('adhkar', 'wudu-dhikr'),
  dhikr('adhkar', 'home-entering-leaving-dhikr', { excused: true }),
  dhikr('adhkar', 'mosque-entering-leaving-dhikr', { menOnly: true }),
  dhikr('adhkar', 'mosque-walking-dhikr', { menOnly: true }),
  dhikr('adhkar', 'eating-drinking-dhikr', { excused: true }),
  dhikr('adhkar', 'riding-dhikr', { excused: true }),
  dhikr('adhkar', 'sleeping-dhikr', { excused: true }),
];
