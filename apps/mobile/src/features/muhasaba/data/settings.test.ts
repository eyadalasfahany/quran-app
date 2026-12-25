import { DEFAULT_MUHASABA_SETTINGS, isExcused, parseMuhasabaSettings, setExcuse, setItemsOn, tableItems, type MuhasabaSettings } from './settings';

const women: MuhasabaSettings = { ...DEFAULT_MUHASABA_SETTINGS, table: 'women' };

describe('the saved choices', () => {
  it('reads what it wrote', () => {
    const saved: MuhasabaSettings = { table: 'women', off: ['witr-prayer'], excuses: [{ from: '2026-12-20', to: null }], home: false };
    expect(parseMuhasabaSettings(JSON.stringify(saved))).toEqual(saved);
  });

  it.each([undefined, '', '{', 'null', '7'])('falls back to the defaults for %p', (raw) => {
    expect(parseMuhasabaSettings(raw)).toEqual(DEFAULT_MUHASABA_SETTINGS);
  });

  it('drops the damaged parts alone', () => {
    const raw = JSON.stringify({ table: 'x', off: ['witr-prayer', 'witr-prayer', 'unknown', 3], excuses: [null, { from: 'x', to: null }, { from: '2026-12-01', to: '2026-12-03' }] });
    expect(parseMuhasabaSettings(raw)).toEqual({ table: null, off: ['witr-prayer'], excuses: [{ from: '2026-12-01', to: '2026-12-03' }], home: true });
  });
});

describe('the excuse', () => {
  it('starts today and ends yesterday, and earlier days keep theirs', () => {
    const on = setExcuse(women, true, '2026-12-20');
    expect(isExcused(on, '2026-12-19')).toBe(false);
    expect(isExcused(on, '2026-12-24')).toBe(true);
    const off = setExcuse(on, false, '2026-12-25');
    expect(off.excuses).toEqual([{ from: '2026-12-20', to: '2026-12-24' }]);
    expect(isExcused(off, '2026-12-24')).toBe(true);
    expect(isExcused(off, '2026-12-25')).toBe(false);
  });

  it('leaves nothing when it is turned on and off on one day, and does not start twice', () => {
    const on = setExcuse(women, true, '2026-12-25');
    expect(setExcuse(on, true, '2026-12-25')).toBe(on);
    expect(setExcuse(on, false, '2026-12-25').excuses).toEqual([]);
  });

  it('is the women’s table’s alone', () => {
    expect(isExcused({ ...setExcuse(women, true, '2026-12-25'), table: 'men' }, '2026-12-25')).toBe(false);
  });
});

it('leaves deeds out and brings them back', () => {
  const off = setItemsOn(women, ['witr-prayer', 'night-prayer'], false);
  expect(off.off).toEqual(['witr-prayer', 'night-prayer']);
  expect(setItemsOn(off, ['witr-prayer'], true).off).toEqual(['night-prayer']);
});

it('has 41 deeds for men and 38 for women', () => {
  expect([tableItems('men').length, tableItems(null).length, tableItems('women').length]).toEqual([41, 41, 38]);
});
