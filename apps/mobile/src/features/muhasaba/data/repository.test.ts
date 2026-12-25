import type { SqlExecutor } from '@/core/db/sql-executor';
import { addActivity, markActivity } from '@/features/rewards/data/activity-repository';
import { METRICS } from '@/features/rewards/data/metrics';

import { openAzkarUserDb } from '../../../../jest/azkar-test-db';
import { knownItems, SIX_QUARTERS_PAGES } from './known';
import { firstMarkedDay, marksBetween, setMark, totalsBetween } from './repository';

describe('muhasaba repository', () => {
  let db: SqlExecutor;
  beforeEach(() => {
    db = openAzkarUserDb().executor;
  });

  const at = (day: number, hour: number, minute = 0) => ({ db, now: () => new Date(2026, 11, day, hour, minute).getTime() });
  const known = (date: string) => knownItems(totalsBetween(date, date, { db }).get(date) ?? new Map());

  it('keeps one tick per deed and day, the last one', () => {
    setMark('2026-12-25', 'fajr', true, at(25, 6));
    setMark('2026-12-25', 'fajr', false, at(25, 7));
    setMark('2026-12-24', 'asr', true, at(25, 8));
    const marks = marksBetween('2026-12-24', '2026-12-25', { db });
    expect(marks.get('2026-12-25')).toEqual(new Map([['fajr', false]]));
    expect(marks.get('2026-12-24')).toEqual(new Map([['asr', true]]));
    expect(marksBetween('2026-12-20', '2026-12-23', { db }).size).toBe(0);
    expect(firstMarkedDay({ db })).toBe('2026-12-24');
  });

  it('has no first day before the first tick', () => {
    expect(firstMarkedDay({ db })).toBeNull();
  });

  it('knows the finished Azkar, Surat al-Kahf and six quarters of reading', () => {
    markActivity('azkar_session:morning', at(25, 7));
    markActivity(METRICS.kahfFriday, at(25, 9));
    addActivity(METRICS.quranPages, SIX_QUARTERS_PAGES - 1, at(25, 10));
    expect(known('2026-12-25')).toEqual(new Set(['morning-dhikr', 'surat-al-kahf']));
    addActivity(METRICS.quranPages, 1, at(25, 11));
    expect(known('2026-12-25')).toContain('quran-reading');
    expect(known('2026-12-24').size).toBe(0);
  });

  it('knows the pages marked in the khatma, without adding them to the mushaf’s own', () => {
    const log = (id: string, pages: number, deletedAt: number | null) =>
      db.run('INSERT INTO khatma_logs (id, plan_id, date, pages_read, last_verse_id, client_updated_at, deleted_at, dirty) VALUES (?, ?, ?, ?, 1, 1, ?, 1)', [id, `plan-${id}`, '2026-12-25', pages, deletedAt]);
    db.run('PRAGMA foreign_keys = OFF');
    addActivity(METRICS.quranPages, 8, at(25, 10));
    log('a', 8, null);
    log('b', 20, 5);
    expect(known('2026-12-25').size).toBe(0);
    log('c', SIX_QUARTERS_PAGES, null);
    expect(known('2026-12-25')).toContain('quran-reading');
  });
});
