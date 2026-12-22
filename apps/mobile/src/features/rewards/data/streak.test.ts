import { addDays, bothDone, computeStreak, monthDayStates, type PauseRange } from './streak';

/** The `count` consecutive days starting at `from`. */
function run(from: string, count: number): string[] {
  return Array.from({ length: count }, (_, index) => addDays(from, index));
}

const NO_PAUSES: PauseRange[] = [];

function streak(
  overrides: Partial<Parameters<typeof computeStreak>[0]> & { credited: readonly string[]; today: string },
) {
  return computeStreak({ pauses: NO_PAUSES, beforeDhuhr: false, allowMakeup: true, ...overrides });
}

describe('addDays', () => {
  it('moves by calendar days across month and year ends', () => {
    expect(addDays('2026-01-31', 1)).toBe('2026-02-01');
    expect(addDays('2026-01-01', -1)).toBe('2025-12-31');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  });

  it('handles 29 February in a leap year and not in a common year', () => {
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDays('2028-02-29', 1)).toBe('2028-03-01');
    expect(addDays('2026-02-28', 1)).toBe('2026-03-01');
    expect(addDays('2028-03-01', -1)).toBe('2028-02-29');
  });

  it('does not move across the daylight-saving weeks of spring', () => {
    expect(addDays('2026-03-07', 1)).toBe('2026-03-08');
    expect(addDays('2026-03-08', 1)).toBe('2026-03-09');
    expect(addDays('2026-03-28', 1)).toBe('2026-03-29');
    expect(addDays('2026-03-29', 1)).toBe('2026-03-30');
  });

  it('rejects a value that is not a date', () => {
    expect(() => addDays('2026-3-1', 1)).toThrow();
  });
});

describe('computeStreak', () => {
  it('reads an empty history as no streak', () => {
    expect(streak({ credited: [], today: '2026-03-10' })).toEqual({
      current: 0,
      longest: 0,
      total: 0,
      todayDone: false,
      atRisk: 'none',
    });
  });

  it('counts one day read today', () => {
    expect(streak({ credited: ['2026-03-10'], today: '2026-03-10' })).toEqual({
      current: 1,
      longest: 1,
      total: 1,
      todayDone: true,
      atRisk: 'none',
    });
  });

  it('keeps one day read yesterday alive while today is still open', () => {
    expect(streak({ credited: ['2026-03-09'], today: '2026-03-10' })).toEqual({
      current: 1,
      longest: 1,
      total: 1,
      todayDone: false,
      atRisk: 'today',
    });
  });

  it('counts 14 days in a row ending today', () => {
    const days = run('2026-03-01', 14);
    expect(streak({ credited: days, today: '2026-03-14' })).toEqual({
      current: 14,
      longest: 14,
      total: 14,
      todayDone: true,
      atRisk: 'none',
    });
  });

  it('breaks the run at a gap and counts the run that ends today', () => {
    const credited = [...run('2026-03-01', 5), ...run('2026-03-07', 4)];
    expect(streak({ credited, today: '2026-03-10' })).toEqual({
      current: 4,
      longest: 5,
      total: 9,
      todayDone: true,
      atRisk: 'none',
    });
  });

  it('shows a streak as at risk today until today is read, then counts today', () => {
    const credited = run('2026-03-01', 9);
    expect(streak({ credited, today: '2026-03-10' })).toMatchObject({ current: 9, atRisk: 'today', todayDone: false });
    expect(streak({ credited: [...credited, '2026-03-10'], today: '2026-03-10' })).toMatchObject({
      current: 10,
      atRisk: 'none',
      todayDone: true,
    });
  });

  it('makes up one missing yesterday before Dhuhr, and the run stays alive', () => {
    const credited = run('2026-03-01', 8);
    expect(streak({ credited, today: '2026-03-10', beforeDhuhr: true })).toEqual({
      current: 8,
      longest: 8,
      total: 8,
      todayDone: false,
      atRisk: 'makeup',
    });
  });

  it('loses the run after Dhuhr when yesterday is missing', () => {
    const credited = run('2026-03-01', 8);
    expect(streak({ credited, today: '2026-03-10', beforeDhuhr: false })).toMatchObject({
      current: 0,
      atRisk: 'none',
    });
  });

  it('does not make up a missing yesterday when makeup is not allowed', () => {
    const credited = run('2026-03-01', 8);
    expect(streak({ credited, today: '2026-03-10', beforeDhuhr: true, allowMakeup: false })).toMatchObject({
      current: 0,
      atRisk: 'none',
    });
  });

  it('does not make up two missed days', () => {
    const credited = run('2026-03-01', 7);
    expect(streak({ credited, today: '2026-03-10', beforeDhuhr: true })).toEqual({
      current: 0,
      longest: 7,
      total: 7,
      todayDone: false,
      atRisk: 'none',
    });
  });

  it('keeps a streak alive over a pause in the middle', () => {
    const credited = [...run('2026-03-01', 4), ...run('2026-03-07', 4)];
    const pauses = [{ from: '2026-03-05', to: '2026-03-06' }];
    expect(streak({ credited, pauses, today: '2026-03-10' })).toEqual({
      current: 8,
      longest: 8,
      total: 8,
      todayDone: true,
      atRisk: 'none',
    });
  });

  it('counts a credited paused day as usual', () => {
    const credited = run('2026-03-01', 10);
    const pauses = [{ from: '2026-03-05', to: '2026-03-06' }];
    expect(streak({ credited, pauses, today: '2026-03-10' })).toMatchObject({ current: 10, longest: 10, total: 10 });
  });

  it('keeps a streak alive over a pause that crosses a month end', () => {
    const credited = [...run('2026-02-20', 7), ...run('2026-03-03', 3)];
    const pauses = [{ from: '2026-02-27', to: '2026-03-02' }];
    expect(streak({ credited, pauses, today: '2026-03-05' })).toMatchObject({ current: 10, longest: 10, total: 10 });
  });

  it('starts the count after a pause at the start of the history', () => {
    const credited = run('2026-03-04', 2);
    const pauses = [{ from: '2026-03-01', to: '2026-03-03' }];
    expect(streak({ credited, pauses, today: '2026-03-05' })).toMatchObject({ current: 2, longest: 2, total: 2 });
  });

  it('keeps the streak alive through a pause on today and yesterday without showing it at risk', () => {
    const credited = run('2026-03-01', 5);
    const pauses = [{ from: '2026-03-06', to: '2026-03-10' }];
    expect(streak({ credited, pauses, today: '2026-03-10' })).toMatchObject({ current: 5, atRisk: 'none' });
  });

  it('keeps the longest run from the past when the current run is short', () => {
    const credited = [...run('2026-01-01', 10), ...run('2026-02-01', 3), ...run('2026-03-09', 2)];
    expect(streak({ credited, today: '2026-03-10' })).toEqual({
      current: 2,
      longest: 10,
      total: 15,
      todayDone: true,
      atRisk: 'none',
    });
  });

  it('counts 29 February in a leap year and joins it to 1 March', () => {
    const credited = ['2028-02-27', '2028-02-28', '2028-02-29', '2028-03-01'];
    expect(streak({ credited, today: '2028-03-01' })).toMatchObject({ current: 4, longest: 4, total: 4 });
  });

  it('joins 28 February to 1 March in a common year', () => {
    expect(streak({ credited: ['2026-02-28', '2026-03-01'], today: '2026-03-01' })).toMatchObject({ current: 2 });
  });

  it('breaks a run at a local date that the clock skipped', () => {
    expect(streak({ credited: ['2026-03-08', '2026-03-10'], today: '2026-03-10' })).toMatchObject({
      current: 1,
      longest: 1,
      total: 2,
    });
  });

  it('counts a local date once when it repeats', () => {
    expect(streak({ credited: ['2026-03-10', '2026-03-10', '2026-03-09'], today: '2026-03-10' })).toMatchObject({
      current: 2,
      total: 2,
    });
  });

  it('keeps a run intact across the daylight-saving weeks', () => {
    expect(streak({ credited: run('2026-03-06', 4), today: '2026-03-09' })).toMatchObject({ current: 4, longest: 4 });
    expect(streak({ credited: run('2026-03-27', 4), today: '2026-03-30' })).toMatchObject({ current: 4, longest: 4 });
  });

  it('accepts unsorted input with duplicates', () => {
    expect(streak({ credited: ['2026-03-03', '2026-03-01', '2026-03-02', '2026-03-02'], today: '2026-03-03' })).toEqual({
      current: 3,
      longest: 3,
      total: 3,
      todayDone: true,
      atRisk: 'none',
    });
  });

  it('ignores credited dates after today', () => {
    expect(streak({ credited: ['2026-03-09', '2026-03-10', '2026-03-11'], today: '2026-03-10' })).toMatchObject({
      current: 2,
      total: 2,
    });
  });
});

describe('monthDayStates', () => {
  const march = {
    year: 2026,
    month: 3,
    credited: ['2026-03-01', '2026-03-02', '2026-03-03', '2026-03-04'],
    makeups: ['2026-03-03'],
    pauses: [{ from: '2026-03-05', to: '2026-03-06' }],
    today: '2026-03-10',
  };

  it('labels each day of the month', () => {
    const states = monthDayStates(march);
    expect(states.size).toBe(31);
    expect(states.get('2026-03-01')).toBe('read');
    expect(states.get('2026-03-03')).toBe('makeup');
    expect(states.get('2026-03-05')).toBe('paused');
    expect(states.get('2026-03-07')).toBe('missed');
    expect(states.get('2026-03-10')).toBe('today');
    expect(states.get('2026-03-11')).toBe('none');
    expect(states.get('2026-03-31')).toBe('none');
  });

  it('shows a credited today as read, not today', () => {
    expect(monthDayStates({ ...march, credited: [...march.credited, '2026-03-10'] }).get('2026-03-10')).toBe('read');
  });

  it('shows a paused today as paused', () => {
    expect(
      monthDayStates({ ...march, pauses: [{ from: '2026-03-10', to: '2026-03-10' }] }).get('2026-03-10'),
    ).toBe('paused');
  });

  it('shows days before the first credited day as none', () => {
    const states = monthDayStates({ ...march, credited: ['2026-03-05'], pauses: [] });
    expect(states.get('2026-03-01')).toBe('none');
    expect(states.get('2026-03-04')).toBe('none');
    expect(states.get('2026-03-07')).toBe('missed');
  });

  it('has 29 days in February of a leap year', () => {
    const states = monthDayStates({ year: 2028, month: 2, credited: [], makeups: [], pauses: [], today: '2028-03-01' });
    expect(states.size).toBe(29);
    expect(states.has('2028-02-29')).toBe(true);
  });
});

describe('bothDone', () => {
  it('returns the dates in both lists, distinct and ascending', () => {
    expect(bothDone(['2026-03-03', '2026-03-01', '2026-03-02'], ['2026-03-02', '2026-03-03', '2026-03-04'])).toEqual([
      '2026-03-02',
      '2026-03-03',
    ]);
    expect(bothDone(['2026-03-01', '2026-03-01'], ['2026-03-01'])).toEqual(['2026-03-01']);
    expect(bothDone([], ['2026-03-01'])).toEqual([]);
  });
});
