import type { SqlExecutor } from '@/core/db/sql-executor';
import { deferActivity, reportActivity } from '@/features/rewards/recording/buffer';

import { openAzkarUserDb } from '../../../../jest/azkar-test-db';
import { reportMuhasabaSession, reportMuhasabaTap, reportMuhasabaUnits } from './recording';

jest.mock('@/features/rewards/recording/buffer', () => ({ reportActivity: jest.fn(), deferActivity: jest.fn() }));

const MAKKAH = { lat: 21.4225, lng: 39.8262 };

describe('muhasaba recording', () => {
  let db: SqlExecutor;
  beforeEach(() => {
    jest.clearAllMocks();
    db = openAzkarUserDb().executor;
  });

  /** Runs the queued writes as the buffer does, at an instant, and returns every row. */
  function run(at: Date) {
    for (const [task] of jest.mocked(deferActivity).mock.calls) {
      task({ db, now: () => at.getTime() });
    }
    return db.all<{ date: string; metric: string }>('SELECT date, metric FROM activity_days ORDER BY metric', []).map((row) => ({ ...row }));
  }

  const key = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

  it('gives the after-prayer Azkar to the prayer just prayed', () => {
    // Makkah, 25 Dec: Dhuhr is about 09:22 UTC and Asr about 12:28 UTC, so 11:00 UTC is between them.
    const at = new Date(Date.UTC(2026, 11, 25, 11));
    reportMuhasabaSession('after_prayer', () => MAKKAH);
    expect(run(at)).toEqual([{ date: key(at), metric: 'item:muhasaba:post-dhuhr-dhikr' }]);
  });

  it('guesses no prayer without a place', () => {
    reportMuhasabaSession('after_prayer', () => null);
    expect(run(new Date(2026, 11, 25, 13))).toEqual([]);
  });

  it('keeps the Azkar of sleep after midnight with their night', () => {
    reportMuhasabaSession('before_sleep', () => null);
    expect(run(new Date(2026, 11, 25, 0, 40))).toEqual([{ date: '2026-12-24', metric: 'item:muhasaba:sleeping-dhikr' }]);
  });

  it('writes nothing for the other sessions, which are read from their own totals', () => {
    reportMuhasabaSession('morning', () => null);
    expect(deferActivity).not.toHaveBeenCalled();
  });

  it('marks the everyday duas said in the Azkar reader', () => {
    reportMuhasabaUnits(['hisn-al-muslim:entry-000016:standard:1', 'hisn-al-muslim:entry-000075:standard:1']);
    expect(run(new Date(2026, 11, 25, 9))).toEqual([{ date: '2026-12-25', metric: 'item:azkar:hisn-al-muslim:entry-000016' }]);
  });

  it('counts the misbaha’s taps when its label names the salawat', () => {
    reportMuhasabaTap('سبحان الله');
    expect(reportActivity).not.toHaveBeenCalled();
    reportMuhasabaTap('اللهم صل على محمد');
    expect(reportActivity).toHaveBeenCalledWith('item:muhasaba:prayer-on-prophet');
  });
});
