import { resetHijriFormatterForTests, toHijri } from '@/features/hijri/data/hijri-date';
import { storage, storageKeys } from '../../../core/storage/mmkv';

import { timesFor } from './prayer-times';
import { EID_AFTER_SUNRISE_MINUTES, eidPrayerStart, lastThirdOfNight, seasonalTimes } from './seasonal-times';

// Makkah, Saudi Arabia. 1 Ramadan 1448 is 8 Feb 2027 (a 29-day month), 1 Shawwal is 9 Mar, 10 Dhul Hijjah is 16 May.
const MAKKAH = { lat: 21.4225, lng: 39.8262 };
const MINUTE = 60_000;

const noon = (year: number, month: number, day: number) => new Date(year, month - 1, day, 12, 0, 0, 0);
const timesOn = (year: number, month: number, day: number) => timesFor(noon(year, month, day), MAKKAH);
const plus = (date: Date, minutes: number) => new Date(date.getTime() + minutes * MINUTE);

/** The seasonal times at `now`, with that day's times as the screen computes them. */
const at = (now: Date, adjustDays = 0) => seasonalTimes(now, timesFor(now, MAKKAH), MAKKAH, adjustDays);

describe('lastThirdOfNight', () => {
  it('is Maghrib plus two thirds of the time to the next Fajr, floored to the minute', () => {
    const maghrib = timesOn(2027, 2, 7).maghrib.getTime();
    const fajr = timesOn(2027, 2, 8).fajr.getTime();

    const result = lastThirdOfNight(noon(2027, 2, 7), MAKKAH);

    expect(result.getTime()).toBe(Math.floor((maghrib + (2 * (fajr - maghrib)) / 3) / MINUTE) * MINUTE);
    expect(result.getSeconds()).toBe(0);
  });

  it('is the same instant the card shows for that night', () => {
    expect(seasonalTimes(plus(timesOn(2027, 2, 7).fajr, 30), timesFor(plus(timesOn(2027, 2, 7).fajr, 30), MAKKAH), MAKKAH, 0).lastThird.getTime()).toBe(
      lastThirdOfNight(noon(2027, 2, 7), MAKKAH).getTime(),
    );
  });
});

describe('eidPrayerStart', () => {
  it('is sunrise plus 15 minutes', () => {
    const sunrise = new Date(2027, 2, 9, 5, 52, 0, 0);

    expect(eidPrayerStart({ sunrise }).getTime()).toBe(sunrise.getTime() + 15 * MINUTE);
  });
});

describe('seasonalTimes', () => {
  beforeEach(() => {
    storage.set(storageKeys.salah.countryCode, 'SA');
  });

  afterEach(() => {
    storage.clearAll();
    resetHijriFormatterForTests();
    jest.restoreAllMocks();
  });

  it('an ordinary day: no Taraweeh, no Zakat, no Eid, only the last third, title night', () => {
    const result = at(noon(2027, 4, 20));

    expect(result).toMatchObject({ title: 'night', taraweeh: false, zakatFitr: false, eid: null });
    expect(result.lastThird).toBeInstanceOf(Date);
  });

  describe('Ramadan 1448 (29 days)', () => {
    it('the first Taraweeh night, after Fajr of 7 Feb, is the evening before 1 Ramadan: title ramadan', () => {
      const result = at(plus(timesOn(2027, 2, 7).fajr, 30));

      expect(result).toMatchObject({ title: 'ramadan', taraweeh: true, zakatFitr: false, eid: null });
    });

    it('6 Feb has no Taraweeh yet', () => {
      expect(at(noon(2027, 2, 6))).toMatchObject({ title: 'night', taraweeh: false, zakatFitr: false, eid: null });
    });

    it('the last third after Fajr of 7 Feb is 2/3 of the way from Maghrib to the next Fajr, floored to the minute', () => {
      const maghrib = timesOn(2027, 2, 7).maghrib.getTime();
      const nextFajr = timesOn(2027, 2, 8).fajr.getTime();
      const expected = Math.floor((maghrib + (2 * (nextFajr - maghrib)) / 3) / MINUTE) * MINUTE;

      const result = at(plus(timesOn(2027, 2, 7).fajr, 30));

      expect(result.lastThird.getTime()).toBe(expected);
      expect(result.lastThird.getSeconds()).toBe(0);
      expect(result.lastThird.getMilliseconds()).toBe(0);
    });

    it('before Fajr of 8 Feb the night in progress is 7 Feb evening, so Taraweeh is still on and the last third is that night\'s', () => {
      const beforeFajr = at(plus(timesOn(2027, 2, 8).fajr, -30));
      const afterFajr = at(plus(timesOn(2027, 2, 7).fajr, 30));

      expect(beforeFajr.taraweeh).toBe(true);
      expect(beforeFajr.lastThird.getTime()).toBe(afterFajr.lastThird.getTime());
    });

    it('7 Mar: Zakat al-Fitr is due (Eid is the day after tomorrow), no Eid row yet', () => {
      expect(at(noon(2027, 3, 7))).toMatchObject({ zakatFitr: true, eid: null, taraweeh: true });
    });

    it('6 Mar: no Zakat al-Fitr yet', () => {
      expect(at(noon(2027, 3, 6)).zakatFitr).toBe(false);
    });

    it('8 Mar after Fajr: no Taraweeh (the evening before Eid), Zakat due, the Eid row starts on 9 Mar at sunrise plus 15', () => {
      const result = at(plus(timesOn(2027, 3, 8).fajr, 30));

      expect(result.taraweeh).toBe(false);
      expect(result.zakatFitr).toBe(true);
      expect(result.eid).toEqual({ name: 'fitr', start: plus(timesOn(2027, 3, 9).sunrise, EID_AFTER_SUNRISE_MINUTES) });
      expect(result.title).toBe('fitr');
    });

    it('8 Mar before Fajr: Taraweeh of the 29th is still on', () => {
      expect(at(plus(timesOn(2027, 3, 8).fajr, -30)).taraweeh).toBe(true);
    });

    it('9 Mar before the Eid start: Zakat is due and the Eid row is on', () => {
      const sunrise = timesOn(2027, 3, 9).sunrise;
      const result = at(plus(sunrise, -5));

      expect(result.zakatFitr).toBe(true);
      expect(result.eid).toEqual({ name: 'fitr', start: plus(sunrise, EID_AFTER_SUNRISE_MINUTES) });
      expect(result.title).toBe('fitr');
    });

    it('9 Mar after the Eid start: Zakat is no longer due, the Eid row stays until Dhuhr', () => {
      const sunrise = timesOn(2027, 3, 9).sunrise;
      const result = at(plus(sunrise, EID_AFTER_SUNRISE_MINUTES + 5));

      expect(result.zakatFitr).toBe(false);
      expect(result.eid?.name).toBe('fitr');
    });

    it('9 Mar after Dhuhr: no Eid row, title night', () => {
      const result = at(plus(timesOn(2027, 3, 9).dhuhr, 30));

      expect(result).toMatchObject({ title: 'night', eid: null, zakatFitr: false, taraweeh: false });
    });

    it('the day after 1 Shawwal is an ordinary night again', () => {
      expect(at(noon(2027, 3, 10))).toMatchObject({ title: 'night', eid: null, zakatFitr: false });
    });
  });

  describe('Eid al-Adha 1448', () => {
    it('15 May: no Zakat, the Eid row is the next day, title adha', () => {
      const result = at(noon(2027, 5, 15));

      expect(result.zakatFitr).toBe(false);
      expect(result.eid).toEqual({ name: 'adha', start: plus(timesOn(2027, 5, 16).sunrise, EID_AFTER_SUNRISE_MINUTES) });
      expect(result.title).toBe('adha');
    });

    it('16 May before Dhuhr: the Eid row is today, from sunrise plus 15', () => {
      const result = at(plus(timesOn(2027, 5, 16).sunrise, 60));

      expect(result.eid).toEqual({ name: 'adha', start: plus(timesOn(2027, 5, 16).sunrise, EID_AFTER_SUNRISE_MINUTES) });
      expect(result.zakatFitr).toBe(false);
    });

    it('16 May after Dhuhr: no Eid row', () => {
      expect(at(plus(timesOn(2027, 5, 16).dhuhr, 10)).eid).toBeNull();
    });

    it('before Fajr uses the night in progress, after Fajr the coming one', () => {
      const beforeFajr = at(plus(timesOn(2027, 5, 15).fajr, -30));
      const afterFajr = at(plus(timesOn(2027, 5, 15).fajr, 30));

      expect(beforeFajr.lastThird.getTime()).toBeLessThan(afterFajr.lastThird.getTime());
      expect(afterFajr.lastThird.getTime()).toBe(
        (() => {
          const maghrib = timesOn(2027, 5, 15).maghrib.getTime();
          const nextFajr = timesOn(2027, 5, 16).fajr.getTime();
          return Math.floor((maghrib + (2 * (nextFajr - maghrib)) / 3) / MINUTE) * MINUTE;
        })(),
      );
    });
  });

  it('the adjustment moves the calendar by a day: +1 on 6 Feb is 7 Feb, so Taraweeh starts', () => {
    expect(at(noon(2027, 2, 6), 1).taraweeh).toBe(true);
  });

  it('the adjustment moves the calendar by a day: -1 on 7 Feb is 6 Feb, so the first Taraweeh is not yet', () => {
    expect(at(plus(timesOn(2027, 2, 7).fajr, 30), 0).taraweeh).toBe(true);
    expect(at(plus(timesOn(2027, 2, 7).fajr, 30), -1).taraweeh).toBe(false);
  });

  it('finds a 30-day Ramadan in the calendar and shows Zakat and the Eid row on its last two days', () => {
    let lastRamadan: Date | null = null;
    for (let d = noon(2026, 1, 1); d.getFullYear() < 2028 && lastRamadan === null; d = new Date(d.getTime() + 86_400_000)) {
      const hijri = toHijri(d, 0);
      if (hijri?.month === 9 && hijri.day === 30) {
        lastRamadan = d;
      }
    }
    expect(lastRamadan).not.toBeNull();
    const day = lastRamadan as Date;

    const dayBefore = at(new Date(day.getFullYear(), day.getMonth(), day.getDate() - 1, 12));
    expect(dayBefore.zakatFitr).toBe(true);
    expect(dayBefore.eid).toBeNull();
    expect(dayBefore.taraweeh).toBe(true);

    const lastDay = at(day);
    expect(lastDay.zakatFitr).toBe(true);
    expect(lastDay.eid?.name).toBe('fitr');
  });

  it('with no platform calendar only the last third shows, title night', () => {
    jest.spyOn(Intl, 'DateTimeFormat').mockImplementation(
      () => ({ resolvedOptions: () => ({ calendar: 'gregory' }) }) as unknown as Intl.DateTimeFormat,
    );
    resetHijriFormatterForTests();

    const result = at(plus(timesOn(2027, 2, 7).fajr, 30));

    expect(result).toMatchObject({ title: 'night', taraweeh: false, zakatFitr: false, eid: null });
    expect(result.lastThird).toBeInstanceOf(Date);
  });
});
