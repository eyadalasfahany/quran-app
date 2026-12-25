import type { HijriDate } from '@/features/hijri/data/hijri-date';

import { dateOfKey } from './day-key';
import { MUHASABA_GROUPS, type MuhasabaGroup, type MuhasabaItem } from './items';
import { isExcused, tableItems, type MuhasabaSettings } from './settings';

const FRIDAY = 5;

export function isFriday(date: string): boolean {
  return dateOfKey(date).getDay() === FRIDAY;
}

/**
 * Whether the Monday and Thursday fast has no place on a Hijri day: Ramadan (its fast is not this deed), the two Eids and
 * the three days of Tashreeq. Without a Hijri calendar on the device the deed stays.
 */
export function isFastExcluded(hijri: HijriDate | null): boolean {
  if (hijri === null) {
    return false;
  }
  const { month, day } = hijri;
  return month === 9 || (month === 10 && day === 1) || (month === 12 && day >= 10 && day <= 13);
}

/** The deeds asked for on a day. A deed that is not for the day is absent, never missed. */
export function dueItems(date: string, settings: MuhasabaSettings, hijri: HijriDate | null): MuhasabaItem[] {
  const weekday = dateOfKey(date).getDay();
  const excused = isExcused(settings, date);
  return tableItems(settings.table).filter((item) => {
    if (settings.off.includes(item.key) || (excused && item.excused !== true)) {
      return false;
    }
    switch (item.days) {
      case 'friday':
        return weekday === FRIDAY;
      case 'notFriday':
        return weekday !== FRIDAY;
      case 'monThu':
        return (weekday === 1 || weekday === 4) && !isFastExcluded(hijri);
      case undefined:
        return true;
    }
  });
}

export type MuhasabaDayItem = MuhasabaItem & {
  done: boolean;
  /** Ticked by what the person did in the app, not by hand. */
  auto: boolean;
};

export type MuhasabaSectionView = { group: MuhasabaGroup; items: MuhasabaDayItem[]; done: number };

export type MuhasabaDayView = {
  date: string;
  friday: boolean;
  excused: boolean;
  sections: MuhasabaSectionView[];
  done: number;
  total: number;
  /** Done weight over due weight, 0 to 100. 100 only when every deed is done. */
  percent: number;
};

function percentOf(items: readonly MuhasabaDayItem[]): number {
  const due = items.reduce((sum, item) => sum + item.weight, 0);
  const done = items.reduce((sum, item) => sum + (item.done ? item.weight : 0), 0);
  if (due === 0) {
    return 0;
  }
  return done === due ? 100 : Math.min(99, Math.round((done / due) * 100));
}

/** One day as the screens draw it. `marks` are the person's own ticks; they win over `known`, what the app recorded. */
export function buildDay(input: {
  date: string;
  settings: MuhasabaSettings;
  hijri: HijriDate | null;
  marks: ReadonlyMap<string, boolean>;
  known: ReadonlySet<string>;
}): MuhasabaDayView {
  const items = dueItems(input.date, input.settings, input.hijri).map((item): MuhasabaDayItem => {
    const mark = input.marks.get(item.key);
    return { ...item, done: mark ?? input.known.has(item.key), auto: mark === undefined && input.known.has(item.key) };
  });
  const sections = MUHASABA_GROUPS.map((group) => {
    const own = items.filter((item) => item.group === group);
    return { group, items: own, done: own.filter((item) => item.done).length };
  }).filter((section) => section.items.length > 0);
  return {
    date: input.date,
    friday: isFriday(input.date),
    excused: isExcused(input.settings, input.date),
    sections,
    done: items.filter((item) => item.done).length,
    total: items.length,
    percent: percentOf(items),
  };
}

/** A section's own share, 0 to 100, for the week's grid. */
export function sectionPercent(section: MuhasabaSectionView): number {
  return percentOf(section.items);
}

/** The average of the days counted so far: from the first day the person kept to today. Null with none. */
export function weekAverage(days: readonly MuhasabaDayView[], firstDay: string | null, today: string): number | null {
  const counted = days.filter((day) => day.date <= today && day.date >= (firstDay ?? today) && day.total > 0);
  return counted.length === 0 ? null : Math.round(counted.reduce((sum, day) => sum + day.percent, 0) / counted.length);
}
