import { buildDay, dueItems, isFastExcluded, sectionPercent, weekAverage } from './day';
import { MUHASABA_ITEMS } from './items';
import { DEFAULT_MUHASABA_SETTINGS, type MuhasabaSettings } from './settings';

// 2026-12-19 is a Saturday, so this is Saturday to Friday.
const WEEK = ['2026-12-19', '2026-12-20', '2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24', '2026-12-25'] as const;
const [SATURDAY, , MONDAY, TUESDAY, , THURSDAY, FRIDAY] = WEEK;
const RAJAB = { year: 1448, month: 7, day: 12 };
const men = DEFAULT_MUHASABA_SETTINGS;
const women: MuhasabaSettings = { ...men, table: 'women' };

const keys = (date: string, settings = men, hijri = RAJAB) => dueItems(date, settings, hijri).map((item) => item.key);
const weight = (date: string, settings = men) => dueItems(date, settings, RAJAB).reduce((sum, item) => sum + item.weight, 0);
const build = (date: string, done: readonly string[] = [], known: readonly string[] = [], settings = men) =>
  buildDay({ date, settings, hijri: RAJAB, marks: new Map(done.map((key) => [key, true])), known: new Set(known) });

describe('the deeds of a day', () => {
  it('has his 41 deeds, each once', () => {
    expect(MUHASABA_ITEMS).toHaveLength(41);
    expect(new Set(MUHASABA_ITEMS.map((item) => item.key)).size).toBe(41);
  });

  it('weighs each day as his sheet does', () => {
    expect(WEEK.map((date) => weight(date))).toEqual([69, 69, 74, 69, 69, 74, 74]);
  });

  it('asks on Friday for the seven Friday deeds, without the sunnah before Dhuhr and without a fast', () => {
    const friday = keys(FRIDAY);
    expect(friday.slice(0, 7)).toEqual(['friday-fitrah-covenant', 'friday-ghusl', 'friday-perfume', 'friday-siwak', 'friday-early-mosque', 'surat-al-kahf', 'prayer-on-prophet']);
    expect(friday).not.toContain('dhuhr-sunnah-before');
    expect(friday).toContain('dhuhr-sunnah-after');
    expect(friday).not.toContain('monday-thursday-fasting');
  });

  it('never asks for a Friday deed on another day', () => {
    for (const date of WEEK.slice(0, 6)) {
      expect(keys(date)).toContain('dhuhr-sunnah-before');
      expect(keys(date).filter((key) => key.startsWith('friday') || key === 'surat-al-kahf' || key === 'prayer-on-prophet')).toEqual([]);
    }
  });

  it('asks for the fast on Monday and Thursday only', () => {
    expect(WEEK.filter((date) => keys(date).includes('monday-thursday-fasting'))).toEqual([MONDAY, THURSDAY]);
  });

  it.each([
    [{ month: 9, day: 1 }, true],
    [{ month: 9, day: 30 }, true],
    [{ month: 10, day: 1 }, true],
    [{ month: 10, day: 2 }, false],
    [{ month: 12, day: 9 }, false],
    [{ month: 12, day: 10 }, true],
    [{ month: 12, day: 13 }, true],
    [{ month: 12, day: 14 }, false],
  ])('on the Hijri day %p the fast is left out: %p', (hijri, excluded) => {
    expect(isFastExcluded({ year: 1448, ...hijri })).toBe(excluded);
    expect(keys(MONDAY, men, { year: 1448, ...hijri }).includes('monday-thursday-fasting')).toBe(!excluded);
  });

  it('keeps the fast when the device has no Hijri calendar', () => {
    expect(isFastExcluded(null)).toBe(false);
  });

  it('leaves the three mosque deeds out of the women’s table', () => {
    const missing = keys(FRIDAY).filter((key) => !keys(FRIDAY, women).includes(key));
    expect(missing).toEqual(['friday-early-mosque', 'mosque-entering-leaving-dhikr', 'mosque-walking-dhikr']);
  });

  it('leaves his nine adhkar in the days of excuse, on a Friday too', () => {
    const excused: MuhasabaSettings = { ...women, excuses: [{ from: THURSDAY, to: null }] };
    const nine = ['waking-dhikr', 'morning-dhikr', 'evening-dhikr', 'bathroom-dhikr', 'clothing-dhikr', 'home-entering-leaving-dhikr', 'eating-drinking-dhikr', 'riding-dhikr', 'sleeping-dhikr'];
    expect(keys(FRIDAY, excused)).toEqual(nine);
    expect(keys(TUESDAY, excused).length).toBeGreaterThan(9);
  });

  it('does not ask for a deed the person left out', () => {
    expect(keys(SATURDAY, { ...men, off: ['duha-prayer'] })).not.toContain('duha-prayer');
  });
});

describe('a day’s view', () => {
  it('takes the percent from the weights', () => {
    const day = build(TUESDAY, ['night-prayer', 'witr-prayer']);
    expect(day).toMatchObject({ done: 2, friday: false, percent: Math.round((5 / 69) * 100) });
    expect(day.sections.map((section) => section.group)).not.toContain('friday');
  });

  it('puts the Friday deeds first on Friday', () => {
    expect(build(FRIDAY).sections[0]).toMatchObject({ group: 'friday', done: 0 });
  });

  it('is 100 only when every deed is done', () => {
    const all = keys(TUESDAY);
    expect(build(TUESDAY, all).percent).toBe(100);
    expect(build(TUESDAY, all.filter((key) => key !== 'witr-prayer')).percent).toBe(99);
  });

  it('is 0, not a wrong number, when nothing is asked for', () => {
    expect(build(TUESDAY, [], [], { ...men, off: MUHASABA_ITEMS.map((item) => item.key) })).toMatchObject({ percent: 0, sections: [], total: 0 });
  });

  it('ticks what the app knows, and lets the person’s own choice win', () => {
    const item = (day: ReturnType<typeof build>, key: string) => day.sections.flatMap((section) => section.items).find((one) => one.key === key);
    expect(item(build(TUESDAY, [], ['morning-dhikr']), 'morning-dhikr')).toMatchObject({ auto: true, done: true });
    const unticked = buildDay({ date: TUESDAY, settings: men, hijri: RAJAB, marks: new Map([['morning-dhikr', false]]), known: new Set(['morning-dhikr']) });
    expect(item(unticked, 'morning-dhikr')).toMatchObject({ auto: false, done: false });
  });

  it('gives each section its own share', () => {
    const night = build(TUESDAY, ['night-prayer']).sections.find((section) => section.group === 'night')!;
    expect(sectionPercent(night)).toBe(44);
  });
});

describe('the week’s average', () => {
  const days = WEEK.map((date) => build(date, date === MONDAY || date === TUESDAY ? keys(date) : []));

  it('counts from the first day kept to today', () => {
    expect(weekAverage(days, MONDAY, THURSDAY)).toBe(50);
    expect(weekAverage(days, '2026-11-01', FRIDAY)).toBe(Math.round(200 / 7));
  });

  it('counts today alone before anything was kept, and has none for a week ahead', () => {
    expect(weekAverage(days, null, TUESDAY)).toBe(100);
    expect(weekAverage(days, null, '2026-12-01')).toBeNull();
  });
});
