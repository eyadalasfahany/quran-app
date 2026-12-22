import { buckets } from './buckets';
import { periodRange } from './period';

describe('buckets', () => {
  it('gives one bar per day for a week, with days after today marked future and not zero', () => {
    const today = '2026-01-05';
    const bars = buckets('week', periodRange('week', today, null), today, () => 0);
    expect(bars.map((bar) => bar.key)).toEqual([
      '2026-01-03',
      '2026-01-04',
      '2026-01-05',
      '2026-01-06',
      '2026-01-07',
      '2026-01-08',
      '2026-01-09',
    ]);
    expect(bars.map((bar) => bar.future)).toEqual([false, false, false, true, true, true, true]);
    expect(bars[3]?.value).toBeNull();
    expect(bars[2]?.value).toBe(0);
  });

  it('gives one bar per day of a month, 29 bars in February of a leap year', () => {
    const bars = buckets('month', periodRange('month', '2028-02-10', null), '2028-02-10', () => 1);
    expect(bars).toHaveLength(29);
    expect(bars.at(-1)?.key).toBe('2028-02-29');
    expect(bars.at(-1)?.future).toBe(true);
  });

  it('gives one bar per month for a year, with future months marked and not zero', () => {
    const bars = buckets('year', periodRange('year', '2026-03-15', null), '2026-03-15', () => 2);
    expect(bars).toHaveLength(12);
    expect(bars[2]).toMatchObject({ key: '2026-03', value: 2 * 15, future: false });
    expect(bars[3]).toMatchObject({ key: '2026-04', value: null, future: true });
  });

  it('gives one bar per month for all, from the first recorded month to today', () => {
    const bars = buckets('all', periodRange('all', '2026-02-10', '2025-11-20'), '2026-02-10', () => 1);
    expect(bars.map((bar) => bar.key)).toEqual(['2025-11', '2025-12', '2026-01', '2026-02']);
    expect(bars[0]).toMatchObject({ start: '2025-11-20', end: '2025-11-30', value: 11 });
    expect(bars[3]).toMatchObject({ start: '2026-02-01', end: '2026-02-10', value: 10 });
  });

  it('keeps unknown days unknown: a bar of only unknown days is null, and a mixed bar sums the known days', () => {
    const range = { start: '2026-01-01', end: '2026-01-31' };
    const bars = buckets('year', { start: '2026-01-01', end: '2026-12-31' }, '2026-02-01', (date) =>
      date >= '2026-01-16' ? 3 : null,
    );
    expect(bars[0]).toMatchObject({ value: 3 * 16 });
    const allUnknown = buckets('year', range, '2026-02-01', () => null);
    expect(allUnknown[0]?.value).toBeNull();
  });

  it('is empty-safe for a first day of use with no data', () => {
    const bars = buckets('all', periodRange('all', '2026-06-01', null), '2026-06-01', () => 0);
    expect(bars).toEqual([{ key: '2026-06', start: '2026-06-01', end: '2026-06-01', value: 0, future: false }]);
  });
});
