import type { SqlExecutor } from '@/core/db/sql-executor';
import { openUserDb } from '@/core/db/user/open';
import type { HijriDate } from '@/features/hijri/data/hijri-date';
import { toHijri } from '@/features/hijri/data/hijri-date';

export type SavedZakatDate = { savedAt: Date; hijri: HijriDate };

type Row = {
  hijri_year: number;
  hijri_month: number;
  hijri_day: number;
  saved_at: number;
};

function dbOf(executor?: SqlExecutor): SqlExecutor {
  return executor ?? openUserDb().executor;
}

/** Stores the Hijri date of `today` and `savedAt`. Replaces the single row id=1. Amounts are never stored. */
export async function saveZakatDate(db: SqlExecutor, today: Date, adjustDays: number): Promise<void> {
  const hijri = toHijri(today, adjustDays);
  if (hijri === null) {
    throw new Error('Hijri calendar unavailable');
  }
  db.run(
    `INSERT INTO zakat_date (id, hijri_year, hijri_month, hijri_day, saved_at)
     VALUES (1, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       hijri_year = excluded.hijri_year,
       hijri_month = excluded.hijri_month,
       hijri_day = excluded.hijri_day,
       saved_at = excluded.saved_at`,
    [hijri.year, hijri.month, hijri.day, today.getTime()],
  );
}

export async function readZakatDate(db?: SqlExecutor): Promise<SavedZakatDate | null> {
  const row = dbOf(db).get<Row>(
    'SELECT hijri_year, hijri_month, hijri_day, saved_at FROM zakat_date WHERE id = 1',
  );
  if (row === undefined) {
    return null;
  }
  return {
    savedAt: new Date(row.saved_at),
    hijri: { year: row.hijri_year, month: row.hijri_month, day: row.hijri_day },
  };
}

export async function clearZakatDate(db?: SqlExecutor): Promise<void> {
  dbOf(db).run('DELETE FROM zakat_date WHERE id = 1');
}
