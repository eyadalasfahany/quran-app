import { resetHijriFormatterForTests, toHijri } from '@/features/hijri/data/hijri-date';
import { storage, storageKeys } from '@/core/storage/mmkv';

import { seasonalFires, type SeasonalFire } from './seasonal-fires';
import { timesFor } from './prayer-times';
import { EID_AFTER_SUNRISE_MINUTES, lastThirdOfNight } from './seasonal-times';

// Makkah, Saudi Arabia. 1 Ramadan 1448 is 8 Feb 2027 (a 29-day month), 1 Shawwal 9 Mar, 10 Dhul Hijjah 16 May.
const MAKKAH = { lat: 21.4225, lng: 39.8262 };
const MINUTE = 60_000;
const NOW = new Date(2027, 1, 6, 12, 0, 0, 0);

const noon = (year: number, month: number, day: number) => new Date(year, month - 1, day, 12, 0, 0, 0);
const timesOn = (year: number, month: number, day: number) => timesFor(noon(year, month, day), MAKKAH);
/** The Taraweeh reminder of the evening of `day`: 15 minutes after Isha. */
const taraweehOn = (year: number, month: number, day: number) =>
  new Date(timesOn(year, month, day).isha.getTime() + 15 * MINUTE);

/** Only the fires of one kind, in order. */
const ofKey = (fires: SeasonalFire[], key: SeasonalFire['key']) => fires.filter((fire) => fire.key === key);

describe('seasonalFires', () => {
  beforeEach(() => {
    storage.set(storageKeys.salah.countryCode, 'SA');
  });

  afterEach(() => {
    storage.clearAll();
    resetHijriFormatterForTests();
    jest.restoreAllMocks();
  });

  describe('Taraweeh', () => {
    it('in season (the first night is within 3 days): the full window of nights, each 15 minutes after Isha', () => {
      const fires = ofKey(seasonalFires(['taraweeh'], NOW, MAKKAH, 0, 3), 'taraweeh');

      expect(fires.map((fire) => fire.date.getTime())).toEqual([
        taraweehOn(2027, 2, 7).getTime(),
        taraweehOn(2027, 2, 8).getTime(),
        taraweehOn(2027, 2, 9).getTime(),
      ]);
    });

    it('out of season (the first night is more than 3 days away): only the first night, so one slot', () => {
      const fires = ofKey(seasonalFires(['taraweeh'], noon(2027, 1, 10), MAKKAH, 0, 3), 'taraweeh');

      expect(fires).toHaveLength(1);
      expect(fires[0]?.date.getTime()).toBe(taraweehOn(2027, 2, 7).getTime());
    });

    it('stops at the end of Ramadan: the evening before Eid has no Taraweeh', () => {
      const fires = ofKey(seasonalFires(['taraweeh'], noon(2027, 3, 5), MAKKAH, 0, 5), 'taraweeh');

      expect(fires.map((fire) => fire.date.getTime())).toEqual([
        taraweehOn(2027, 3, 5).getTime(),
        taraweehOn(2027, 3, 6).getTime(),
        taraweehOn(2027, 3, 7).getTime(),
      ]);
    });

    it('a Hijri adjustment of +1 moves the first night one day earlier (the calendar shows 1 Ramadan on 7 Feb)', () => {
      const [first] = ofKey(seasonalFires(['taraweeh'], NOW, MAKKAH, 1, 1), 'taraweeh');

      expect(first?.date.getTime()).toBe(taraweehOn(2027, 2, 6).getTime());
    });

    it('a Hijri adjustment of -1 moves the first night one day later', () => {
      const [first] = ofKey(seasonalFires(['taraweeh'], NOW, MAKKAH, -1, 1), 'taraweeh');

      expect(first?.date.getTime()).toBe(taraweehOn(2027, 2, 8).getTime());
    });
  });

  describe('the last third of the night', () => {
    it('takes the next nights, each at the last third of its night', () => {
      const fires = ofKey(seasonalFires(['lastThird'], NOW, MAKKAH, 0, 3), 'lastThird');

      expect(fires).toHaveLength(3);
      expect(fires[0]?.date.getTime()).toBe(lastThirdOfNight(noon(2027, 2, 6), MAKKAH).getTime());
      for (const fire of fires) {
        expect(fire.date.getTime()).toBeGreaterThan(NOW.getTime());
      }
    });

    it('before Fajr the night in progress is still ahead: its last third is the first fire', () => {
      // After Isha of 7 Feb and before its last third (about 01:20): the night in progress is still ahead.
      // Counted back from that night's own time, so the test also holds on a machine set to UTC (CI).
      const beforeFajr = new Date(lastThirdOfNight(noon(2027, 2, 7), MAKKAH).getTime() - 50 * MINUTE);
      const [first] = ofKey(seasonalFires(['lastThird'], beforeFajr, MAKKAH, 0, 3), 'lastThird');

      expect(first?.date.getTime()).toBe(lastThirdOfNight(noon(2027, 2, 7), MAKKAH).getTime());
      expect(first?.date.getTime()).toBeGreaterThan(beforeFajr.getTime());
    });

    it('after Fajr the coming night is the first fire, not the one that has passed', () => {
      const afterFajr = new Date(timesOn(2027, 2, 8).fajr.getTime() + 60 * MINUTE);
      const [first] = ofKey(seasonalFires(['lastThird'], afterFajr, MAKKAH, 0, 3), 'lastThird');

      expect(first?.date.getTime()).toBe(lastThirdOfNight(noon(2027, 2, 8), MAKKAH).getTime());
    });
  });

  describe('Zakat al-Fitr', () => {
    it('fires at 09:00 on the day before the next 1 Shawwal', () => {
      const [fire] = ofKey(seasonalFires(['zakatFitr'], NOW, MAKKAH, 0, 3), 'zakatFitr');

      expect(fire?.date).toEqual(new Date(2027, 2, 8, 9, 0, 0, 0));
    });

    it('once that 09:00 is past it rolls to the next year (the next 1 Shawwal after it)', () => {
      const [fire] = ofKey(seasonalFires(['zakatFitr'], new Date(2027, 2, 8, 10, 0, 0, 0), MAKKAH, 0, 3), 'zakatFitr');

      expect(fire?.date.getFullYear()).toBe(2028);
      expect(fire?.date.getHours()).toBe(9);
      const eid = new Date(fire!.date.getFullYear(), fire!.date.getMonth(), fire!.date.getDate() + 1, 12);
      expect(toHijri(eid, 0)).toMatchObject({ month: 10, day: 1 });
    });
  });

  describe('the Eid prayer', () => {
    it('fires 30 minutes before the next Eid prayer starts (sunrise plus 15), and names that Eid', () => {
      const [fire] = ofKey(seasonalFires(['eid'], NOW, MAKKAH, 0, 3), 'eid');
      const start = new Date(timesOn(2027, 3, 9).sunrise.getTime() + EID_AFTER_SUNRISE_MINUTES * MINUTE);

      expect(fire?.date.getTime()).toBe(start.getTime() - 30 * MINUTE);
      expect(fire?.eid).toEqual({ name: 'fitr', start });
    });

    it('after the Eid al-Fitr reminder has passed, the next one is Eid al-Adha', () => {
      const [fire] = ofKey(seasonalFires(['eid'], noon(2027, 3, 10), MAKKAH, 0, 3), 'eid');

      expect(fire?.eid?.name).toBe('adha');
      expect(fire?.eid?.start.getTime()).toBe(timesOn(2027, 5, 16).sunrise.getTime() + EID_AFTER_SUNRISE_MINUTES * MINUTE);
    });
  });

  it('returns one fire per enabled kind, and only the enabled kinds', () => {
    const fires = seasonalFires(['lastThird', 'zakatFitr'], NOW, MAKKAH, 0, 3);

    expect(new Set(fires.map((fire) => fire.key))).toEqual(new Set(['lastThird', 'zakatFitr']));
  });

  it('every date is strictly after now', () => {
    const fires = seasonalFires(['lastThird', 'taraweeh', 'zakatFitr', 'eid'], NOW, MAKKAH, 0, 3);

    for (const fire of fires) {
      expect(fire.date.getTime()).toBeGreaterThan(NOW.getTime());
    }
  });

  it('returns nothing without coordinates, with no kind enabled, or with no nights', () => {
    expect(seasonalFires(['lastThird', 'eid'], NOW, null, 0, 3)).toEqual([]);
    expect(seasonalFires([], NOW, MAKKAH, 0, 3)).toEqual([]);
    expect(seasonalFires(['lastThird'], NOW, MAKKAH, 0, 0)).toEqual([]);
  });

  it('with no platform calendar only the last third of the night is scheduled', () => {
    jest.spyOn(Intl, 'DateTimeFormat').mockImplementation(
      () => ({ resolvedOptions: () => ({ calendar: 'gregory' }) }) as unknown as Intl.DateTimeFormat,
    );
    resetHijriFormatterForTests();

    const fires = seasonalFires(['lastThird', 'taraweeh', 'zakatFitr', 'eid'], NOW, MAKKAH, 0, 3);

    expect(fires).toHaveLength(3);
    expect(new Set(fires.map((fire) => fire.key))).toEqual(new Set(['lastThird']));
  });
});
