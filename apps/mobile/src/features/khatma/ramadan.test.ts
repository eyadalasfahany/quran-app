import { resetHijriFormatterForTests } from '@/features/hijri/data/hijri-date';

import { addDays } from './data/plan';
import { keyToDate } from './khatma-form';
import { nextRamadan } from './ramadan';

afterEach(() => {
  jest.restoreAllMocks();
  resetHijriFormatterForTests();
});

describe('nextRamadan (ADR 0130 item 5)', () => {
  it('from 22 Dec 2026 with no adjustment starts on 8 Feb 2027, for 29 or 30 days', () => {
    const next = nextRamadan(new Date(2026, 11, 22, 12), 0);
    expect(next?.startDate).toBe('2027-02-08');
    expect([29, 30]).toContain(next?.days);
  });

  it('inside Ramadan starts today and counts the days left, the first day included', () => {
    const full = nextRamadan(new Date(2026, 11, 22, 12), 0)?.days ?? 0;
    // 15 Feb 2027 is the 8th day of Ramadan 1448.
    const inside = nextRamadan(new Date(2027, 1, 15, 12), 0);
    expect(inside).toEqual({ startDate: '2027-02-15', days: full - 7 });
  });

  it('the day after Ramadan ends goes to the next year', () => {
    const full = nextRamadan(new Date(2026, 11, 22, 12), 0)?.days ?? 0;
    const after = keyToDate(addDays('2027-02-08', full));
    const next = nextRamadan(new Date(after.getFullYear(), after.getMonth(), after.getDate(), 12), 0);
    expect(next?.startDate.startsWith('2028')).toBe(true);
  });

  it('a one-day adjustment moves the start by a day', () => {
    const plain = nextRamadan(new Date(2026, 11, 22, 12), 0);
    const shifted = nextRamadan(new Date(2026, 11, 22, 12), 1);
    expect(plain).not.toBeNull();
    // A +1 adjustment shows the day one later, so the Gregorian day that reads 1 Ramadan is 7 Feb.
    expect(shifted?.startDate).toBe('2027-02-07');
  });

  it('is null when the device has no Hijri calendar', () => {
    const RealFormat = Intl.DateTimeFormat;
    jest.spyOn(Intl, 'DateTimeFormat').mockImplementation(((locale?: string, options?: Intl.DateTimeFormatOptions) => {
      const real = new RealFormat(locale, options);
      return { formatToParts: (d: Date) => real.formatToParts(d), resolvedOptions: () => ({ calendar: 'gregory' }) };
    }) as unknown as typeof Intl.DateTimeFormat);
    resetHijriFormatterForTests();

    expect(nextRamadan(new Date(2026, 11, 22, 12), 0)).toBeNull();
  });
});
