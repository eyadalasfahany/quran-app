import { addMonths, daysBetween, dayOfWeek, monthEndOf, periodRange, previousRange } from './period';

describe('periodRange', () => {
  it('starts the week on Saturday and runs seven days, so a Sunday is the second day of its week', () => {
    // 3 Jan 2026 is a Saturday; 4 Jan is a Sunday.
    expect(periodRange('week', '2026-01-03', null)).toEqual({ start: '2026-01-03', end: '2026-01-09' });
    expect(periodRange('week', '2026-01-04', null)).toEqual({ start: '2026-01-03', end: '2026-01-09' });
    expect(periodRange('week', '2026-01-09', null)).toEqual({ start: '2026-01-03', end: '2026-01-09' });
  });

  it('runs a week over the new year', () => {
    // 1 Jan 2027 is a Friday: its week starts on Saturday 26 Dec 2026.
    expect(periodRange('week', '2027-01-01', null)).toEqual({ start: '2026-12-26', end: '2027-01-01' });
  });

  it('runs month and year as Gregorian calendar periods', () => {
    expect(periodRange('month', '2028-02-10', null)).toEqual({ start: '2028-02-01', end: '2028-02-29' });
    expect(periodRange('month', '2027-02-10', null)).toEqual({ start: '2027-02-01', end: '2027-02-28' });
    expect(periodRange('year', '2026-06-01', null)).toEqual({ start: '2026-01-01', end: '2026-12-31' });
  });

  it('starts all at the first recorded day, or today when nothing is recorded', () => {
    expect(periodRange('all', '2026-06-01', '2025-03-10')).toEqual({ start: '2025-03-10', end: '2026-06-01' });
    expect(periodRange('all', '2026-06-01', null)).toEqual({ start: '2026-06-01', end: '2026-06-01' });
  });

  it('keeps day arithmetic whole across a DST change (29 March in Europe)', () => {
    expect(daysBetween('2026-03-28', '2026-03-30')).toBe(2);
    expect(periodRange('month', '2026-03-15', null)).toEqual({ start: '2026-03-01', end: '2026-03-31' });
  });

  it('gives the weekday on which a date falls, Sunday as 0', () => {
    expect(dayOfWeek('2026-01-04')).toBe(0);
    expect(dayOfWeek('2026-01-03')).toBe(6);
  });
});

describe('month helpers', () => {
  it('finds month ends, including February of a leap year', () => {
    expect(monthEndOf('2028-02-14')).toBe('2028-02-29');
    expect(monthEndOf('2027-02-14')).toBe('2027-02-28');
    expect(monthEndOf('2026-01-31')).toBe('2026-01-31');
  });

  it('moves a month back or forward across a year', () => {
    expect(addMonths('2026-01-01', -1)).toBe('2025-12-01');
    expect(addMonths('2026-12-01', 1)).toBe('2027-01-01');
  });
});

describe('previousRange', () => {
  it('compares a week so far with the same days of the week before', () => {
    // Today is Wednesday 7 Jan 2026: five days so far (Sat to Wed).
    expect(previousRange('week', '2026-01-07')).toEqual({ start: '2025-12-27', end: '2025-12-31' });
  });

  it('compares the first day of a week with one day of the week before', () => {
    expect(previousRange('week', '2026-01-03')).toEqual({ start: '2025-12-27', end: '2025-12-27' });
  });

  it('compares a month so far with the same days of the month before', () => {
    expect(previousRange('month', '2026-02-10')).toEqual({ start: '2026-01-01', end: '2026-01-10' });
  });

  it('clamps a month to the last day of a shorter earlier month: 31 March against February', () => {
    expect(previousRange('month', '2027-03-31')).toEqual({ start: '2027-02-01', end: '2027-02-28' });
  });

  it('keeps 29 February against a 31-day January, and 1 March against a leap February', () => {
    expect(previousRange('month', '2028-02-29')).toEqual({ start: '2028-01-01', end: '2028-01-29' });
    expect(previousRange('month', '2028-03-01')).toEqual({ start: '2028-02-01', end: '2028-02-01' });
  });

  it('compares a year so far with the same days of the year before, clamped in a leap year', () => {
    expect(previousRange('year', '2027-03-01')).toEqual({ start: '2026-01-01', end: '2026-03-01' });
    expect(previousRange('year', '2028-12-31')).toEqual({ start: '2027-01-01', end: '2027-12-31' });
  });

  it('has no earlier period for all', () => {
    expect(previousRange('all', '2026-06-01')).toBeNull();
  });
});
