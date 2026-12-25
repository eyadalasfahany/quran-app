import { prayerNameKey } from './prayer-name';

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
});
