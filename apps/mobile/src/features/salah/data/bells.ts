import { storage, storageKeys } from '../../../core/storage/mmkv';
import type { SeasonalRowKey } from './seasonal-times';
import type { NextPrayerName } from './prayer-times';

/** A bell: one of the five prayers, or a seasonal reminder (ADR 0150). */
export type BellName = NextPrayerName | SeasonalRowKey;

const bellKey: Record<BellName, string> = {
  fajr: storageKeys.salah.bellFajr,
  dhuhr: storageKeys.salah.bellDhuhr,
  asr: storageKeys.salah.bellAsr,
  maghrib: storageKeys.salah.bellMaghrib,
  isha: storageKeys.salah.bellIsha,
  taraweeh: storageKeys.salah.bellTaraweeh,
  zakatFitr: storageKeys.salah.bellZakatFitr,
  eid: storageKeys.salah.bellEid,
  lastThird: storageKeys.salah.bellLastThird,
};

/** The prayers that have a bell: the five obligatory ones. الشروق is a marker and has none. */
export const BELL_PRAYERS = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as const satisfies readonly NextPrayerName[];

/** The seasonal bells (ADR 0150). Off until the user turns them on; `armDefaultPrayerBells` never arms them. */
export const SEASONAL_BELLS = ['taraweeh', 'zakatFitr', 'eid', 'lastThird'] as const satisfies readonly SeasonalRowKey[];

/** The i18n key of a bell's name, shared by the Salah row, the Settings switch and the Reminders hub. */
const BELL_NAME_KEYS = {
  fajr: 'home.salah.fajr',
  dhuhr: 'home.salah.dhuhr',
  asr: 'home.salah.asr',
  maghrib: 'home.salah.maghrib',
  isha: 'home.salah.isha',
  taraweeh: 'salah.seasonal.taraweeh.name',
  zakatFitr: 'salah.seasonal.zakatFitr.name',
  eid: 'salah.seasonal.eid.name',
  lastThird: 'salah.seasonal.lastThird.name',
} as const satisfies Record<BellName, string>;

export const bellNameKey = (name: BellName): (typeof BELL_NAME_KEYS)[BellName] => BELL_NAME_KEYS[name];

/** The MMKV key of a bell, so a subscriber can re-read it when it changes. */
export const bellStorageKey = (name: BellName): string => bellKey[name];

// An unset bell reads as off. `armDefaultPrayerBells` turns unset bells on once location is approved (ADR 0064); an explicit false is the user's choice and stays.
export const getBellEnabled = (name: BellName): boolean => storage.getBoolean(bellKey[name]) ?? false;

/** Whether the user has never set this bell (its key is absent). An explicit false is a choice, so it is not unset. */
export const isBellUnset = (name: BellName): boolean => storage.getBoolean(bellKey[name]) === undefined;

export const setBellEnabled = (name: BellName, enabled: boolean): void => {
  storage.set(bellKey[name], enabled);
};
