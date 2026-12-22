import { isFirstOfMonth, isFirstOfWeek, weekStartOf } from './week-month';

describe('week and month edges', () => {
  it('starts the week on Saturday', () => {
    // 2026-12-19 is a Saturday; 2026-12-18 is the Friday before it.
    expect(weekStartOf('2026-12-19')).toBe('2026-12-19');
    expect(weekStartOf('2026-12-18')).toBe('2026-12-12');
    expect(weekStartOf('2026-12-25')).toBe('2026-12-19');
  });

  it('is the first of the week on Saturday after a Friday, not on the Friday', () => {
    expect(isFirstOfWeek('2026-12-19', '2026-12-18')).toBe(true);
    expect(isFirstOfWeek('2026-12-18', '2026-12-17')).toBe(false);
    expect(isFirstOfWeek('2026-12-25', '2026-12-19')).toBe(false);
    expect(isFirstOfWeek('2026-12-26', '2026-12-25')).toBe(true);
  });

  it('is the first of the week when there is no previous report', () => {
    expect(isFirstOfWeek('2026-12-22', null)).toBe(true);
  });

  it('is the first of the month only when the previous report is in an earlier month', () => {
    expect(isFirstOfMonth('2026-12-01', '2026-11-30')).toBe(true);
    expect(isFirstOfMonth('2026-12-31', '2026-12-01')).toBe(false);
    expect(isFirstOfMonth('2026-01-03', null)).toBe(true);
  });
});
