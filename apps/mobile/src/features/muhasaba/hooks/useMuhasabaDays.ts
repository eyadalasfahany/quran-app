import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';

import { useHijriAdjustment } from '@/features/hijri/data/adjustment';
import { toHijri } from '@/features/hijri/data/hijri-date';
import { flushActivity, subscribeActivity } from '@/features/rewards/recording/buffer';

import { buildDay, type MuhasabaDayView } from '../data/day';
import { dateOfKey } from '../data/day-key';
import { knownItems } from '../data/known';
import { firstMarkedDay, marksBetween, totalsBetween } from '../data/repository';
import { useMuhasabaVersion } from '../data/store';
import { useMuhasabaSettings } from './useMuhasabaSettings';

const NO_MARKS: ReadonlyMap<string, boolean> = new Map();
const NO_TOTALS: ReadonlyMap<string, number> = new Map();

type Rows = { marks: ReadonlyMap<string, ReadonlyMap<string, boolean>>; totals: ReadonlyMap<string, ReadonlyMap<string, number>>; firstDay: string | null };

/** The app opens even when user.db could not be prepared: its days are then empty, and Home still opens. */
function readRows(from: string, to: string): Rows {
  try {
    return { marks: marksBetween(from, to), totals: totalsBetween(from, to), firstDay: firstMarkedDay() };
  } catch {
    return { marks: new Map(), totals: new Map(), firstDay: null };
  }
}

export type MuhasabaDays = {
  days: MuhasabaDayView[];
  /** The first day the person ticked anything, or null. */
  firstDay: string | null;
  /** What the app recorded on a day, for the «اقرأ» links. */
  totalsOf: (date: string) => ReadonlyMap<string, number>;
};

/**
 * The days `dates` (consecutive, oldest first) as the screens draw them. Read again after a tick, after the app records
 * something (Azkar, a dua, pages), after a change of the choices, and when the screen comes back to the front.
 */
export function useMuhasabaDays(dates: readonly string[]): MuhasabaDays {
  const { settings } = useMuhasabaSettings();
  const [adjustDays] = useHijriAdjustment();
  const version = useMuhasabaVersion();
  const [recorded, setRecorded] = useState(0);
  useEffect(() => subscribeActivity(() => setRecorded((value) => value + 1)), []);
  useFocusEffect(
    useCallback(() => {
      // What was just done on the screen before is written now, so its tick is there on arrival.
      flushActivity();
      setRecorded((value) => value + 1);
    }, []),
  );

  const from = dates[0] ?? '';
  const to = dates[dates.length - 1] ?? '';
  const rows = useMemo(
    () => readRows(from, to),
    // `version` and `recorded` are change counters: a new value means the rows may have changed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [from, to, version, recorded],
  );
  const totalsOf = (date: string) => rows.totals.get(date) ?? NO_TOTALS;
  const days = dates.map((date) =>
    buildDay({ date, settings, hijri: toHijri(dateOfKey(date), adjustDays), marks: rows.marks.get(date) ?? NO_MARKS, known: knownItems(totalsOf(date)) }),
  );
  return { days, firstDay: rows.firstDay, totalsOf };
}
