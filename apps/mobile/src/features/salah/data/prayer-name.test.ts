import { noonOf, prayerNameKey } from './prayer-name';
import { timesFor } from './prayer-times';

describe('prayerNameKey', () => {
  it('names Dhuhr الجمعة on a Friday only', () => {
    expect(prayerNameKey('dhuhr', new Date(2026, 11, 24, 12))).toBe('home.salah.dhuhr');
    expect(prayerNameKey('dhuhr', new Date(2026, 11, 25, 12))).toBe('home.salah.jumuah');
    expect(prayerNameKey('dhuhr', new Date(2026, 11, 26, 12))).toBe('home.salah.dhuhr');
  });

  it('keeps every other name on a Friday', () => {
    for (const name of ['fajr', 'sunrise', 'asr', 'maghrib', 'isha'] as const) {
      expect(prayerNameKey(name, new Date(2026, 11, 25, 12))).toBe(`home.salah.${name}`);
    }
  });

  it('names a label with no prayer time after the phone\'s own day, at any hour', () => {
    expect(prayerNameKey('dhuhr', noonOf(new Date(2026, 11, 24, 23, 59)))).toBe('home.salah.dhuhr');
    expect(prayerNameKey('dhuhr', noonOf(new Date(2026, 11, 25, 0, 1)))).toBe('home.salah.jumuah');
  });

  describe('in the prayer\'s own place, whatever the phone\'s zone', () => {
    // Setting process.env.TZ has no effect inside Jest, so the phone's zone is simulated on the two getters the rule reads.
    const setPhoneOffset = (hours: number) => {
      const local = (at: Date) => new Date(at.getTime() + hours * 3_600_000);
      jest.spyOn(Date.prototype, 'getHours').mockImplementation(function (this: Date) {
        return local(this).getUTCHours();
      });
      jest.spyOn(Date.prototype, 'getDay').mockImplementation(function (this: Date) {
        return local(this).getUTCDay();
      });
    };
    afterEach(() => jest.restoreAllMocks());

    const MAKKAH = { lat: 21.4225, lng: 39.8262 };
    const LOS_ANGELES = { lat: 34.05, lng: -118.24 };
    const AUCKLAND = { lat: -36.85, lng: 174.76 };

    it.each([
      ['Los Angeles from Auckland', 13, LOS_ANGELES],
      ['Makkah from Honolulu', -10, MAKKAH],
      ['Auckland from Los Angeles', -8, AUCKLAND],
      ['Makkah from Makkah', 3, MAKKAH],
      ['Auckland from Auckland', 13, AUCKLAND],
    ])('%s: only Friday\'s Dhuhr is الجمعة', (_, offset, coords) => {
      const times = [24, 25, 26].map((day) => timesFor(new Date(2026, 11, day, 12), coords).dhuhr);
      setPhoneOffset(offset);
      expect(times.map((at) => prayerNameKey('dhuhr', at))).toEqual(['home.salah.dhuhr', 'home.salah.jumuah', 'home.salah.dhuhr']);
    });

    it('keeps the phone\'s day where the civil date is ahead of the solar one (Samoa)', () => {
      setPhoneOffset(13);
      // Friday 25 December, 12:27 in Apia, is still Thursday in UTC.
      const at = new Date('2026-12-24T23:27:00Z');
      expect(at.getDay()).toBe(5);
      expect(prayerNameKey('dhuhr', at)).toBe('home.salah.jumuah');
    });
  });
});
