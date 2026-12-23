import { streakBandAt } from './day-streak';

const PAUSE = [{ from: '2026-12-10', to: '2026-12-11' }];

describe('streakBandAt', () => {
  it('is none when the day itself is not credited', () => {
    expect(streakBandAt('2026-12-10', ['2026-12-08', '2026-12-09'], [])).toBe('none');
  });

  it('reads the run that ends on the day', () => {
    const days = Array.from({ length: 7 }, (_, index) => `2026-12-${String(index + 1).padStart(2, '0')}`);
    expect(streakBandAt('2026-12-07', days, [])).toBe('7_29');
    expect(streakBandAt('2026-12-06', days, [])).toBe('1_6');
  });

  it('ignores credits after the day it is asked for', () => {
    expect(streakBandAt('2026-12-05', ['2026-12-05', '2026-12-06'], [])).toBe('1_6');
    expect(streakBandAt('2026-12-05', ['2026-12-06'], [])).toBe('none');
  });

  it('skips back over a paused day without breaking the run', () => {
    const days = ['2026-12-08', '2026-12-09', '2026-12-12'];
    expect(streakBandAt('2026-12-12', days, PAUSE)).toBe('1_6');
    expect(streakBandAt('2026-12-11', days, PAUSE)).toBe('1_6');
  });

  it('reaches the 100 band with a long run', () => {
    const days: string[] = [];
    for (let index = 0; index < 100; index += 1) {
      const date = new Date(Date.UTC(2026, 0, 1 + index)).toISOString().slice(0, 10);
      days.push(date);
    }
    expect(streakBandAt(days[99] as string, days, [])).toBe('100_plus');
    expect(streakBandAt(days[98] as string, days, [])).toBe('30_99');
  });
});
