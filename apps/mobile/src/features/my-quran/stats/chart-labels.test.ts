import type { Bucket } from './buckets';
import { bucketMidday, labelledIndexes, todayIndex } from './chart-labels';

function bucket(start: string, future: boolean): Bucket {
  return { key: start, start, end: start, value: future ? null : 1, future };
}

describe('labelledIndexes', () => {
  it('labels all seven days of a week', () => {
    expect([...labelledIndexes('week', 7)]).toEqual([0, 1, 2, 3, 4, 5, 6]);
  });

  it('labels every fifth day of a month, so no labels overlap', () => {
    expect([...labelledIndexes('month', 31)]).toEqual([0, 5, 10, 15, 20, 25, 30]);
    expect([...labelledIndexes('month', 28)]).toEqual([0, 5, 10, 15, 20, 25]);
  });

  it('labels all twelve months of a year', () => {
    expect(labelledIndexes('year', 12).size).toBe(12);
  });

  it('labels at most six bars for all', () => {
    for (const count of [1, 2, 6, 7, 13, 40, 100]) {
      expect(labelledIndexes('all', count).size).toBeLessThanOrEqual(6);
    }
    expect([...labelledIndexes('all', 0)]).toEqual([]);
    expect(labelledIndexes('all', 7).has(0)).toBe(true);
  });
});

describe('todayIndex', () => {
  it('is the last bar that is not in the future', () => {
    const buckets = [bucket('2026-03-29', false), bucket('2026-03-30', false), bucket('2026-03-31', false), bucket('2026-04-01', true)];
    expect(todayIndex(buckets)).toBe(2);
  });

  it('is -1 when every bar is in the future or there are none', () => {
    expect(todayIndex([bucket('2026-04-01', true)])).toBe(-1);
    expect(todayIndex([])).toBe(-1);
  });
});

describe('bucketMidday', () => {
  it('returns local noon of the first day', () => {
    expect(new Date(bucketMidday(bucket('2026-03-31', false))).getHours()).toBe(12);
    expect(new Date(bucketMidday(bucket('2026-03-31', false))).getDate()).toBe(31);
  });
});
