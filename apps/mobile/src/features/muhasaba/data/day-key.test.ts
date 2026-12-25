import { dateOfKey, dayStart, isDayKey, muhasabaDayKey, shiftDayKey, weekKeys, weekStartKey } from './day-key';

const at = (day: number, hour: number, minute = 0) => new Date(2026, 11, day, hour, minute);

describe('the muhasaba day', () => {
  it('ends at Fajr, so the night belongs to the day before it', () => {
    const fajr = at(25, 5, 16);
    expect(muhasabaDayKey(at(25, 0, 30), fajr)).toBe('2026-12-24');
    expect(muhasabaDayKey(at(25, 5, 15), fajr)).toBe('2026-12-24');
    expect(muhasabaDayKey(at(25, 5, 16), fajr)).toBe('2026-12-25');
    expect(muhasabaDayKey(at(25, 23, 59), fajr)).toBe('2026-12-25');
  });

  it('ends at 4:00 without a place', () => {
    expect(muhasabaDayKey(at(25, 3, 59), null)).toBe('2026-12-24');
    expect(muhasabaDayKey(at(25, 4), null)).toBe('2026-12-25');
  });

  it('ignores a Fajr that is not in this phone’s night', () => {
    for (const odd of [at(25, 14), at(24, 5), new Date(Number.NaN)]) {
      expect(dayStart(at(25, 9), odd)).toEqual(at(25, 4));
    }
  });

  it('crosses a month and a year', () => {
    expect(muhasabaDayKey(new Date(2027, 0, 1, 1), null)).toBe('2026-12-31');
    expect(shiftDayKey('2026-12-31', 1)).toBe('2027-01-01');
  });
});

describe('the week', () => {
  it('runs from Saturday to Friday', () => {
    const week = weekKeys('2026-12-19');
    expect(week.map((key) => dateOfKey(key).getDay())).toEqual([6, 0, 1, 2, 3, 4, 5]);
    expect(week.map(weekStartKey)).toEqual(Array(7).fill('2026-12-19'));
    expect(weekStartKey('2026-12-26')).toBe('2026-12-26');
  });
});

it.each([['2026-12-25', true], ['2026-02-30', false], ['25-12-2026', false], [undefined, false], [['2026-12-25'], false]])('%p is a day: %p', (value, valid) => {
  expect(isDayKey(value)).toBe(valid);
});
