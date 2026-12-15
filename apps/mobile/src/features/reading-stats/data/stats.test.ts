import { addDays, currentStreak, goalDaysInLast, longestStreak, periodSummary, weekDays, weekdayOf } from './stats';
import type { DayPages } from './types';

function day(date: string, pages: number): DayPages {
  return { date, pages };
}

describe('date helpers', () => {
  it('adds days across month and year ends, and leap days', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2027-01-01', -1)).toBe('2026-12-31');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDays('2028-02-29', 1)).toBe('2028-03-01');
  });

  it('gives the weekday with 0 = Sunday', () => {
    expect(weekdayOf('2026-12-13')).toBe(0); // Sunday
    expect(weekdayOf('2026-12-19')).toBe(6); // Saturday
  });

  it('keeps day arithmetic whole across the DST changes of 29 Mar and 25 Oct 2026', () => {
    expect(addDays('2026-03-28', 1)).toBe('2026-03-29');
    expect(addDays('2026-03-29', 1)).toBe('2026-03-30');
    expect(addDays('2026-10-24', 1)).toBe('2026-10-25');
    expect(addDays('2026-10-25', 1)).toBe('2026-10-26');
    expect(addDays('2026-10-25', -1)).toBe('2026-10-24');
  });
});

describe('currentStreak', () => {
  it('is zero for an empty history', () => {
    expect(currentStreak([], '2026-12-15', 1)).toBe(0);
  });

  it('counts today and the days before it when today meets the goal', () => {
    const days = [day('2026-12-13', 2), day('2026-12-14', 1), day('2026-12-15', 3)];
    expect(currentStreak(days, '2026-12-15', 1)).toBe(3);
  });

  it('counts from yesterday when today is not met yet', () => {
    const days = [day('2026-12-12', 1), day('2026-12-13', 1), day('2026-12-14', 1)];
    expect(currentStreak(days, '2026-12-15', 1)).toBe(3);
  });

  it('is zero when today and yesterday are both unmet', () => {
    const days = [day('2026-12-12', 1), day('2026-12-13', 1)];
    expect(currentStreak(days, '2026-12-15', 1)).toBe(0);
  });

  it('is broken by a gap', () => {
    const days = [day('2026-12-10', 1), day('2026-12-12', 1), day('2026-12-13', 1), day('2026-12-14', 1)];
    expect(currentStreak(days, '2026-12-14', 1)).toBe(3);
  });

  it('ignores days with zero pages and unsorted input', () => {
    const days = [day('2026-12-15', 1), day('2026-12-13', 0), day('2026-12-14', 1)];
    expect(currentStreak(days, '2026-12-15', 1)).toBe(2);
  });

  it('counts a day with 4 pages as unmet when the target is 5', () => {
    const days = [day('2026-12-13', 5), day('2026-12-14', 4), day('2026-12-15', 5)];
    expect(currentStreak(days, '2026-12-15', 5)).toBe(1);
  });
});

describe('longestStreak', () => {
  it('is zero for an empty history', () => {
    expect(longestStreak([], 1)).toBe(0);
  });

  it('finds the longest run across the whole history, not only the current one', () => {
    const days = [
      day('2026-11-01', 1),
      day('2026-11-02', 1),
      day('2026-11-03', 1),
      day('2026-11-04', 1),
      day('2026-12-10', 1),
      day('2026-12-11', 1),
      day('2026-12-15', 1),
    ];
    expect(longestStreak(days, 1)).toBe(4);
    expect(currentStreak(days, '2026-12-15', 1)).toBe(1);
  });

  it('is never smaller than the current streak', () => {
    const days = [day('2026-12-13', 1), day('2026-12-14', 1), day('2026-12-15', 1)];
    expect(longestStreak(days, 1)).toBeGreaterThanOrEqual(currentStreak(days, '2026-12-15', 1));
  });

  it('respects the goal: a 4-page day breaks a target of 5', () => {
    const days = [day('2026-12-13', 5), day('2026-12-14', 4), day('2026-12-15', 5), day('2026-12-16', 5)];
    expect(longestStreak(days, 5)).toBe(2);
  });

  it('joins runs across a month boundary and a leap day', () => {
    const days = [day('2028-02-28', 1), day('2028-02-29', 1), day('2028-03-01', 1)];
    expect(longestStreak(days, 1)).toBe(3);
  });
});

describe('weekDays', () => {
  it('starts on Saturday when weekStart is 6', () => {
    // 2026-12-15 is a Tuesday; the Saturday-start week runs 12–18 Dec.
    const days = [day('2026-12-12', 1), day('2026-12-13', 0), day('2026-12-14', 2)];
    const week = weekDays(days, '2026-12-15', 1, 6);

    expect(week.map((d) => d.date)).toEqual([
      '2026-12-12',
      '2026-12-13',
      '2026-12-14',
      '2026-12-15',
      '2026-12-16',
      '2026-12-17',
      '2026-12-18',
    ]);
    expect(week.map((d) => d.weekday)).toEqual([6, 0, 1, 2, 3, 4, 5]);
    expect(week.map((d) => d.state)).toEqual(['met', 'missed', 'met', 'today', 'future', 'future', 'future']);
  });

  it('starts on Sunday when weekStart is 0', () => {
    const days = [day('2026-12-13', 1)];
    const week = weekDays(days, '2026-12-15', 1, 0);

    expect(week.map((d) => d.date)[0]).toBe('2026-12-13');
    expect(week.map((d) => d.weekday)).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(week.map((d) => d.state)).toEqual(['met', 'missed', 'today', 'future', 'future', 'future', 'future']);
  });

  it('shows today as met when today meets the goal', () => {
    const week = weekDays([day('2026-12-15', 3)], '2026-12-15', 1, 0);
    expect(week[2]?.state).toBe('met');
  });

  it('caps the fraction at 1 and scales it by the target', () => {
    const week = weekDays([day('2026-12-13', 4), day('2026-12-14', 10)], '2026-12-15', 5, 0);
    expect(week[0]?.fraction).toBeCloseTo(0.8);
    expect(week[1]?.fraction).toBe(1);
    expect(week[2]?.fraction).toBe(0);
  });

  it('crosses a month boundary', () => {
    // 2027-01-01 is a Friday; the Saturday-start week is 26 Dec – 1 Jan.
    const week = weekDays([], '2027-01-01', 1, 6);
    expect(week.map((d) => d.date)).toEqual([
      '2026-12-26',
      '2026-12-27',
      '2026-12-28',
      '2026-12-29',
      '2026-12-30',
      '2026-12-31',
      '2027-01-01',
    ]);
  });
});

describe('goalDaysInLast', () => {
  it('counts goal days among the last 30 days ending today', () => {
    const days = [day('2026-12-15', 1), day('2026-11-16', 2), day('2026-11-15', 9), day('2026-12-01', 0)];
    // 2026-11-15 is 30 days before 2026-12-15, so it is outside the window.
    expect(goalDaysInLast(days, '2026-12-15', 1)).toBe(2);
  });

  it('is zero for an empty history', () => {
    expect(goalDaysInLast([], '2026-12-15', 1)).toBe(0);
  });
});

describe('periodSummary', () => {
  const days = [
    day('2026-12-01', 4),
    day('2026-12-02', 2),
    day('2026-12-15', 6),
    day('2026-11-20', 3),
    day('2026-11-21', 0),
  ];

  it('week: sums the week containing today and compares with the week before', () => {
    const summary = periodSummary(days, '2026-12-15', 'week', 6);
    expect(summary.start).toBe('2026-12-12');
    expect(summary.end).toBe('2026-12-18');
    expect(summary.buckets).toHaveLength(7);
    expect(summary.pages).toBe(6);
    expect(summary.daysRead).toBe(1);
    expect(summary.averagePerReadDay).toBe(6);
    expect(summary.previousPages).toBe(0);
    expect(summary.changePercent).toBeNull();
    expect(summary.buckets.find((b) => b.isCurrent)?.key).toBe('2026-12-15');
  });

  it('month: one day bucket per day, comparing with the previous calendar month', () => {
    const summary = periodSummary(days, '2026-12-15', 'month', 0);
    expect(summary.start).toBe('2026-12-01');
    expect(summary.end).toBe('2026-12-31');
    expect(summary.buckets).toHaveLength(31);
    expect(summary.pages).toBe(12);
    expect(summary.daysRead).toBe(3);
    expect(summary.averagePerReadDay).toBe(4);
    expect(summary.previousPages).toBe(3);
    expect(summary.changePercent).toBe(300);
    expect(summary.buckets.at(-1)?.pages).toBe(0);
  });

  it('month: February 2028 has 29 days', () => {
    const summary = periodSummary([day('2028-02-29', 2)], '2028-02-29', 'month', 0);
    expect(summary.end).toBe('2028-02-29');
    expect(summary.buckets).toHaveLength(29);
    expect(summary.pages).toBe(2);
  });

  it('year: twelve month buckets, comparing with the previous year', () => {
    const summary = periodSummary(days, '2026-12-15', 'year', 0);
    expect(summary.start).toBe('2026-01-01');
    expect(summary.end).toBe('2026-12-31');
    expect(summary.buckets).toHaveLength(12);
    expect(summary.buckets[0]).toEqual({ key: '2026-01', kind: 'month', pages: 0, isCurrent: false });
    expect(summary.buckets[10]).toEqual({ key: '2026-11', kind: 'month', pages: 3, isCurrent: false });
    expect(summary.buckets[11]).toEqual({ key: '2026-12', kind: 'month', pages: 12, isCurrent: true });
    expect(summary.pages).toBe(15);
    expect(summary.daysRead).toBe(4);
    expect(summary.previousPages).toBe(0);
    expect(summary.changePercent).toBeNull();
  });

  it('all: month buckets from the first month with data to today, with no previous period', () => {
    const summary = periodSummary(days, '2026-12-15', 'all', 0);
    expect(summary.start).toBe('2026-11-01');
    expect(summary.buckets.map((b) => b.key)).toEqual(['2026-11', '2026-12']);
    expect(summary.buckets.map((b) => b.pages)).toEqual([3, 12]);
    expect(summary.pages).toBe(15);
    expect(summary.previousPages).toBeNull();
    expect(summary.changePercent).toBeNull();
  });

  it('all: falls back to today’s month when there is no data', () => {
    const summary = periodSummary([], '2026-12-15', 'all', 0);
    expect(summary.buckets.map((b) => b.key)).toEqual(['2026-12']);
    expect(summary.pages).toBe(0);
    expect(summary.averagePerReadDay).toBe(0);
  });

  it('gives a change percent when the previous period is smaller, and a negative one when it is larger', () => {
    const up = periodSummary([day('2026-12-15', 4), day('2026-12-08', 2)], '2026-12-15', 'week', 0);
    expect(up.pages).toBe(4);
    expect(up.previousPages).toBe(2);
    expect(up.changePercent).toBe(100);

    const down = periodSummary([day('2026-12-15', 1), day('2026-12-08', 4)], '2026-12-15', 'week', 0);
    expect(down.changePercent).toBe(-75);
  });

  it('keeps future days at zero', () => {
    const summary = periodSummary([day('2026-12-20', 9)], '2026-12-15', 'month', 0);
    expect(summary.pages).toBe(0);
    expect(summary.buckets.find((b) => b.key === '2026-12-20')?.pages).toBe(0);
  });

  it('works across the DST changes of 29 Mar and 25 Oct 2026', () => {
    const dst = [day('2026-03-28', 1), day('2026-03-29', 1), day('2026-03-30', 1)];
    // Week of Monday 30 Mar 2026 (Sunday start): 29 Mar – 4 Apr, the DST change day included.
    const spring = periodSummary(dst, '2026-03-30', 'week', 0);
    expect(spring.buckets.map((b) => b.key)).toEqual([
      '2026-03-29',
      '2026-03-30',
      '2026-03-31',
      '2026-04-01',
      '2026-04-02',
      '2026-04-03',
      '2026-04-04',
    ]);
    expect(spring.pages).toBe(2);
    expect(spring.previousPages).toBe(1);

    // Week of Monday 26 Oct 2026 (Sunday start): 25 Oct – 31 Oct, the DST change day included.
    const autumn = periodSummary(
      [day('2026-10-24', 1), day('2026-10-25', 1), day('2026-10-26', 1)],
      '2026-10-26',
      'week',
      0,
    );
    expect(autumn.buckets[0]?.key).toBe('2026-10-25');
    expect(autumn.pages).toBe(2);
    expect(autumn.previousPages).toBe(1);
    expect(autumn.changePercent).toBe(100);
  });
});

describe('a goal that changes mid-run (ADR 0116, 15 Dec 2026)', () => {
  // Goal 1 page up to 3 Dec, goal 3 pages from 4 Dec: the days before the change keep the goal they had.
  const goalOn = (date: string) => (date >= '2026-12-04' ? 3 : 1);
  const days = [
    day('2026-12-01', 1),
    day('2026-12-02', 1),
    day('2026-12-03', 1),
    day('2026-12-04', 3),
    day('2026-12-05', 1), // after the change: 1 page does not meet 3
    day('2026-12-06', 3),
  ];

  it('counts a 1-page day before the change as a goal day, and a 1-page day after it as missed', () => {
    expect(currentStreak(days.slice(0, 4), '2026-12-04', goalOn)).toBe(4);
    // Today's 1 page is short of 3, so the run counts from 4 Dec back through the 1-page days before the change.
    expect(currentStreak(days, '2026-12-05', goalOn)).toBe(4);
    // 5 Dec is missed under the new goal, so it breaks the run to today.
    expect(currentStreak(days, '2026-12-06', goalOn)).toBe(1);
  });

  it('finds the longest run across the change', () => {
    // 1–4 Dec are goal days (1 page before, 3 pages on the day of the change); 5 Dec breaks the run.
    expect(longestStreak(days, goalOn)).toBe(4);
  });

  it('counts the goal days of the last 30 with the goal of each day', () => {
    // 6, 4, 3, 2, 1 Dec are goal days; 5 Dec is not.
    expect(goalDaysInLast(days, '2026-12-06', goalOn, 30)).toBe(5);
  });

  it('judges each day of the week, and its fraction, by its own goal', () => {
    // Week from Wednesday 2 Dec to Tuesday 8 Dec.
    const week = weekDays(
      [day('2026-12-02', 1), day('2026-12-03', 1), day('2026-12-04', 1), day('2026-12-05', 1), day('2026-12-06', 3)],
      '2026-12-06',
      goalOn,
      3,
    );
    expect(week.map((d) => d.state)).toEqual(['met', 'met', 'missed', 'missed', 'met', 'future', 'future']);
    expect(week[1]?.fraction).toBe(1);
    expect(week[2]?.fraction).toBeCloseTo(1 / 3);
    expect(week[4]?.fraction).toBe(1);
  });

  it('gives the same figures for a fixed number and for a function that returns it', () => {
    const rows = [day('2026-12-13', 2), day('2026-12-14', 1), day('2026-12-15', 3)];
    expect(currentStreak(rows, '2026-12-15', () => 2)).toBe(currentStreak(rows, '2026-12-15', 2));
    expect(longestStreak(rows, () => 2)).toBe(longestStreak(rows, 2));
    expect(goalDaysInLast(rows, '2026-12-15', () => 2)).toBe(goalDaysInLast(rows, '2026-12-15', 2));
  });
});
