import { storage, storageKeys } from '@/core/storage/mmkv';

import { isDayKey, shiftDayKey } from './day-key';
import { MUHASABA_ITEMS, type MuhasabaItem } from './items';

export type MuhasabaTable = 'men' | 'women';

/** Days of the excuse, both ends included. `to` is null while it goes on. */
export type ExcuseRange = { from: string; to: string | null };

export type MuhasabaSettings = {
  /** Null until the person chooses; his men's table is shown meanwhile. */
  table: MuhasabaTable | null;
  /** Deeds the person left out, by key. */
  off: string[];
  excuses: ExcuseRange[];
  /** The «محاسبة اليوم» row in Home's «تقدّم اليوم». */
  home: boolean;
};

export const DEFAULT_MUHASABA_SETTINGS: MuhasabaSettings = { table: null, off: [], excuses: [], home: true };

const KNOWN_KEYS = new Set(MUHASABA_ITEMS.map((item) => item.key));

function parseExcuse(value: unknown): ExcuseRange | null {
  const range = value as Partial<ExcuseRange> | null;
  if (range === null || typeof range !== 'object' || !isDayKey(range.from) || !(range.to === null || isDayKey(range.to))) {
    return null;
  }
  return { from: range.from, to: range.to };
}

/** The saved choices, or the defaults for a missing or damaged value. Each field is checked on its own. */
export function parseMuhasabaSettings(raw: string | undefined): MuhasabaSettings {
  if (raw === undefined) {
    return DEFAULT_MUHASABA_SETTINGS;
  }
  try {
    const parsed = JSON.parse(raw) as Partial<Record<keyof MuhasabaSettings, unknown>>;
    return {
      table: parsed.table === 'men' || parsed.table === 'women' ? parsed.table : null,
      off: Array.isArray(parsed.off) ? [...new Set(parsed.off.filter((key): key is string => KNOWN_KEYS.has(key)))] : [],
      excuses: Array.isArray(parsed.excuses) ? parsed.excuses.map(parseExcuse).filter((range): range is ExcuseRange => range !== null) : [],
      home: parsed.home !== false,
    };
  } catch {
    return DEFAULT_MUHASABA_SETTINGS;
  }
}

export function saveMuhasabaSettings(settings: MuhasabaSettings): void {
  storage.set(storageKeys.muhasaba, JSON.stringify(settings));
}

/** The excuse belongs to his women's table only. */
export function isExcused(settings: MuhasabaSettings, date: string): boolean {
  return settings.table === 'women' && settings.excuses.some((range) => date >= range.from && (range.to === null || date <= range.to));
}

/** Starts the excuse today, or ends it yesterday: today is counted in full again. Earlier days keep what they were. */
export function setExcuse(settings: MuhasabaSettings, on: boolean, today: string): MuhasabaSettings {
  if (on) {
    return isExcused(settings, today) ? settings : { ...settings, excuses: [...settings.excuses, { from: today, to: null }] };
  }
  const yesterday = shiftDayKey(today, -1);
  return {
    ...settings,
    excuses: settings.excuses
      .map((range) => (range.to === null || range.to >= today ? { ...range, to: yesterday } : range))
      .filter((range) => range.to === null || range.from <= range.to),
  };
}

/** Leaves deeds out, or brings them back. */
export function setItemsOn(settings: MuhasabaSettings, keys: readonly string[], on: boolean): MuhasabaSettings {
  const others = settings.off.filter((key) => !keys.includes(key));
  return { ...settings, off: on ? others : [...others, ...keys] };
}

/** His table for the person: the women's one has no mosque deeds. */
export function tableItems(table: MuhasabaTable | null): MuhasabaItem[] {
  return MUHASABA_ITEMS.filter((item) => table !== 'women' || item.menOnly !== true);
}
