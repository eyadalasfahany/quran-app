import { ayahOfTheDayId, ayahOfTheDayIdForKey, dayNumber, localDateKey } from './ayah-of-the-day';

// Local calendar dates, so the tests hold in any time zone.
const day = (year: number, month: number, date: number, hour = 12) => new Date(year, month - 1, date, hour);

describe('ayahOfTheDayId', () => {
  it('gives verse 1 on the epoch', () => {
    expect(ayahOfTheDayId(day(2026, 1, 1))).toBe(1);
  });

  it('gives verse 2 the next day', () => {
    expect(ayahOfTheDayId(day(2026, 1, 2))).toBe(2);
  });

  it('gives verse 1 again 6236 days after the epoch', () => {
    const later = new Date(2026, 0, 1 + 6236, 12);
    expect(dayNumber(later)).toBe(6236);
    expect(ayahOfTheDayId(later)).toBe(1);
  });

  it('stays within 1…6236 before the epoch', () => {
    const before = day(2025, 1, 1);
    expect(dayNumber(before)).toBeLessThan(0);
    const id = ayahOfTheDayId(before);
    expect(id).toBeGreaterThanOrEqual(1);
    expect(id).toBeLessThanOrEqual(6236);
  });

  it('gives consecutive ids across the spring DST change in Europe', () => {
    // 29 March 2026 is a 23-hour local day in most of Europe; the id must still step by one.
    expect(ayahOfTheDayId(day(2026, 3, 29, 12))).toBe(ayahOfTheDayId(day(2026, 3, 28, 12)) + 1);
    expect(ayahOfTheDayId(day(2026, 3, 30, 12))).toBe(ayahOfTheDayId(day(2026, 3, 29, 12)) + 1);
  });

  it('gives consecutive ids across the autumn DST change', () => {
    // 25 October 2026 is a 25-hour local day in most of Europe.
    expect(ayahOfTheDayId(day(2026, 10, 25, 23))).toBe(ayahOfTheDayId(day(2026, 10, 24, 1)) + 1);
  });
});

describe('ayahOfTheDayIdForKey', () => {
  it('matches the id of the date the key names', () => {
    expect(ayahOfTheDayIdForKey('2026-03-29')).toBe(ayahOfTheDayId(day(2026, 3, 29)));
    expect(ayahOfTheDayIdForKey(localDateKey(day(2026, 10, 25)))).toBe(ayahOfTheDayId(day(2026, 10, 25)));
  });
});

describe('localDateKey', () => {
  it('formats the local calendar date with two-digit month and day', () => {
    expect(localDateKey(day(2026, 3, 5))).toBe('2026-03-05');
  });
});
