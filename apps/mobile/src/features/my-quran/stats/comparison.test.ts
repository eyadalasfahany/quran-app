import type { DayRange } from './period';
import { comparison } from './comparison';
import type { RangeSum } from './series';

/** A sum over a fixed set of day values; a day missing from `days` has no row. */
function sumerOf(days: Record<string, number>, unknownBefore: string | null = null) {
  return (range: DayRange): RangeSum => {
    let total: number | null = null;
    let complete = true;
    let hasData = false;
    for (const [date, value] of Object.entries(days)) {
      if (date >= range.start && date <= range.end) {
        total = (total ?? 0) + value;
        hasData = true;
      }
    }
    if (unknownBefore !== null && range.start < unknownBefore) {
      complete = false;
    }
    return { total, complete, hasData };
  };
}

describe('comparison', () => {
  it('compares this period so far with the same days before it', () => {
    const sumOf = sumerOf({ '2025-12-28': 4, '2026-01-04': 9, '2026-01-07': 2 });
    expect(comparison('week', '2026-01-07', sumOf)).toEqual({ current: 11, previous: 4 });
  });

  it('is null when the earlier part has no data', () => {
    expect(comparison('week', '2026-01-07', sumerOf({ '2026-01-05': 3 }))).toBeNull();
  });

  it('is null for all, which has no earlier period', () => {
    expect(comparison('all', '2026-01-07', sumerOf({ '2025-12-28': 4 }))).toBeNull();
  });

  it('is null when a day of the earlier part is unknown, such as reading time before it was first recorded', () => {
    expect(comparison('week', '2026-01-07', sumerOf({ '2025-12-28': 4 }, '2026-01-01'))).toBeNull();
  });

  it('compares a month clamped to a shorter earlier month', () => {
    const sumOf = sumerOf({ '2027-02-01': 1, '2027-02-28': 5, '2027-03-31': 2 });
    expect(comparison('month', '2027-03-31', sumOf)).toEqual({ current: 2, previous: 6 });
  });
});
