import { canonicalReport, type ReportBody } from './canonical';

const BASE: ReportBody = {
  date: '2026-12-21',
  platform: 'ios',
  pages: 3,
  ayahs: 25,
  reading_minutes: 12,
  listening_minutes: 4,
  tasbih: 100,
  azkar_sessions: 2,
  hadith_read: 1,
  duas_read: 0,
  badges: { bronze: 2, silver: 1, gold: 0, platinum: 0 },
  streak_band: '7_29',
  first_of_week: true,
  first_of_month: false,
  badge_ids: ['pages.total.1', 'dhikr.100', 'hadith.read.1'],
};

describe('canonicalReport', () => {
  it('builds the literal string the server signs', () => {
    expect(canonicalReport(BASE)).toBe(
      'usage:v1:2026-12-21:ios:3:25:12:4:100:2:1:0:2:1:0:0:7_29:1:0:dhikr.100,hadith.read.1,pages.total.1',
    );
  });

  it('sorts badge ids by code unit, not by locale', () => {
    const line = canonicalReport({ ...BASE, badge_ids: ['b', 'B', 'a'] });
    expect(line.endsWith(':B,a,b')).toBe(true);
  });

  it('leaves the ids empty after the last colon when none were earned, and writes 0 for a false flag', () => {
    const line = canonicalReport({ ...BASE, badge_ids: [], first_of_week: false, first_of_month: true });
    expect(line).toBe('usage:v1:2026-12-21:ios:3:25:12:4:100:2:1:0:2:1:0:0:7_29:0:1:');
  });

  it('treats absent badge ids as none and does not change the input', () => {
    const input: ReportBody = { ...BASE, badge_ids: ['z', 'a'] };
    canonicalReport(input);
    expect(input.badge_ids).toEqual(['z', 'a']);
    expect(canonicalReport({ ...BASE, badge_ids: undefined })).toMatch(/:$/);
  });
});
