import type { ActivityRow } from '@/features/rewards/data/activity-repository';

import { dayTotals } from './day-totals';

const DAY = '2026-12-10';

function row(metric: string, value: number, date = DAY): ActivityRow {
  return { date, metric, value };
}

describe('dayTotals', () => {
  it('maps every metric to its report field', () => {
    const rows: ActivityRow[] = [
      row('quran_pages', 3),
      row('quran_ayahs', 25),
      row('quran_read_seconds', 754),
      row('quran_listen_seconds', 3599),
      row('sibha_taps', 133),
      row('azkar_session:morning', 1),
      row('azkar_session:evening', 1),
      row('hadith_read', 2),
      row('dua_read', 4),
    ];
    expect(dayTotals(rows, DAY)).toEqual({
      pages: 3,
      ayahs: 25,
      reading_minutes: 12,
      listening_minutes: 59,
      tasbih: 133,
      azkar_sessions: 2,
      hadith_read: 2,
      duas_read: 4,
    });
  });

  it('is zero for every field when the day has no rows', () => {
    expect(dayTotals([], DAY)).toEqual({
      pages: 0,
      ayahs: 0,
      reading_minutes: 0,
      listening_minutes: 0,
      tasbih: 0,
      azkar_sessions: 0,
      hadith_read: 0,
      duas_read: 0,
    });
  });

  it('reads only the given day and ignores other metrics', () => {
    const rows = [row('quran_pages', 9, '2026-12-09'), row('quran_pages', 2), row('reading_day', 1)];
    expect(dayTotals(rows, DAY).pages).toBe(2);
    expect(dayTotals(rows, DAY).azkar_sessions).toBe(0);
  });

  it('counts every azkar session category and floors odd values to whole non-negative numbers', () => {
    const rows = [
      row('azkar_session:morning', 1),
      row('azkar_session:after_prayer', 2),
      row('quran_read_seconds', 59.9),
      row('sibha_taps', -4),
    ];
    const totals = dayTotals(rows, DAY);
    expect(totals.azkar_sessions).toBe(3);
    expect(totals.reading_minutes).toBe(0);
    expect(totals.tasbih).toBe(0);
  });
});
