import { duaToRead, EVERYDAY_DUAS, everydayUnitMetric, isSalawatLabel, KNOWN_TOTALS, knownItems, muhasabaMetric } from './known';
import { MUHASABA_ITEMS } from './items';

const dua = (key: string) => `item:dua:${key}`;
const totals = (...metrics: string[]) => new Map(metrics.map((metric) => [metric, 1]));

describe('what the app knows', () => {
  it('names only deeds of the sheet', () => {
    const keys = MUHASABA_ITEMS.map((item) => item.key);
    for (const key of [...KNOWN_TOTALS.map((total) => total.item), ...Object.keys(EVERYDAY_DUAS)]) {
      expect(keys).toContain(key);
    }
  });

  it('never claims a prayer, the night prayer, the fast or the memorising', () => {
    const all = knownItems(new Map([...KNOWN_TOTALS.map((total): [string, number] => [total.metric, 1000]), ...Object.values(EVERYDAY_DUAS).flat().map((one): [string, number] => [dua(`sunnah-hisn:${one.hisn[0]}`), 1])]));
    for (const key of ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha', 'fajr-sunnah-before', 'duha-prayer', 'night-prayer', 'witr-prayer', 'monday-thursday-fasting', 'quran-memorization', 'friday-ghusl']) {
      expect(all).not.toContain(key);
    }
  });

  it('knows a deed with two occasions once a dua of each was read', () => {
    expect(knownItems(totals(dua('sunnah-hisn:18'))).size).toBe(0);
    expect(knownItems(totals(dua('sunnah-hisn:18'), dua('masnun:154')))).toEqual(new Set(['home-entering-leaving-dhikr']));
    expect(knownItems(totals(dua('hisn-al-muslim:entry-000018'), 'item:azkar:hisn-al-muslim:entry-000016'))).toEqual(new Set(['home-entering-leaving-dhikr']));
  });

  it('knows a deed with one occasion from one dua', () => {
    expect(knownItems(totals(dua('sunnah-hisn:206')))).toEqual(new Set(['riding-dhikr']));
  });

  it('knows the salawat at a hundred', () => {
    const metric = muhasabaMetric('prayer-on-prophet');
    expect(knownItems(new Map([[metric, 99]])).size).toBe(0);
    expect(knownItems(new Map([[metric, 100]]))).toEqual(new Set(['prayer-on-prophet']));
  });

  it('opens the occasion that is still to read', () => {
    expect(duaToRead('home-entering-leaving-dhikr', new Map())).toBe('sunnah-hisn:18');
    expect(duaToRead('home-entering-leaving-dhikr', totals(dua('sunnah-hisn:18')))).toBe('sunnah-hisn:16');
    expect(duaToRead('fajr', new Map())).toBeNull();
  });

  it('reads an Azkar unit’s entry, for the everyday duas alone', () => {
    expect(everydayUnitMetric('hisn-al-muslim:entry-000016:standard:1')).toBe('item:azkar:hisn-al-muslim:entry-000016');
    expect(everydayUnitMetric('hisn-al-muslim:entry-000075:standard:1')).toBeNull();
    expect(everydayUnitMetric('unit-a')).toBeNull();
  });

  it.each([
    ['اللهم صلِّ على محمد', true],
    ['الصلاة على النبي ﷺ', true],
    ['اللَّهُمَّ صَلِّ وَسَلِّمْ عَلَى نَبِيِّنَا', true],
    ['Salawat', true],
    ['سبحان الله', false],
    ['قبل الصلاة', false],
    ['', false],
  ])('the label %p names the salawat: %p', (label, named) => {
    expect(isSalawatLabel(label)).toBe(named);
  });
});
