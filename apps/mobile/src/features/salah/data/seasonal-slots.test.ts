import { storage, storageKeys } from '@/core/storage/mmkv';

import { setBellEnabled } from './bells';
import { seasonalSlotsUsed } from './seasonal-slots';

// 6 Feb 2027 is three days ahead of 1 Ramadan 1448 (8 Feb): the Taraweeh window is in season.
const IN_SEASON = new Date(2027, 1, 6, 12, 0, 0, 0);
// 10 Jan 2027 is a month before Ramadan: out of season.
const OUT_OF_SEASON = new Date(2027, 0, 10, 12, 0, 0, 0);

describe('seasonalSlotsUsed (ADR 0150)', () => {
  afterEach(() => {
    storage.clearAll();
  });

  it('takes no slot while every seasonal bell is off', () => {
    expect(seasonalSlotsUsed(IN_SEASON)).toBe(0);
  });

  it('the last third takes 3 nights of slots, the iOS window, whatever the platform', () => {
    setBellEnabled('lastThird', true);

    expect(seasonalSlotsUsed(OUT_OF_SEASON)).toBe(3);
  });

  it('Taraweeh takes 3 slots in season and 1 out of season', () => {
    setBellEnabled('taraweeh', true);

    expect(seasonalSlotsUsed(IN_SEASON)).toBe(3);
    expect(seasonalSlotsUsed(OUT_OF_SEASON)).toBe(1);
  });

  it('Zakat al-Fitr and the Eid prayer take one each', () => {
    setBellEnabled('zakatFitr', true);
    expect(seasonalSlotsUsed(OUT_OF_SEASON)).toBe(1);
    setBellEnabled('eid', true);

    expect(seasonalSlotsUsed(OUT_OF_SEASON)).toBe(2);
  });

  it('with every seasonal bell on in season: 3 + 3 + 1 + 1', () => {
    setBellEnabled('lastThird', true);
    setBellEnabled('taraweeh', true);
    setBellEnabled('zakatFitr', true);
    setBellEnabled('eid', true);

    expect(seasonalSlotsUsed(IN_SEASON)).toBe(8);
  });

  it('a bell the user set to off takes no slot', () => {
    storage.set(storageKeys.salah.bellLastThird, false);

    expect(seasonalSlotsUsed(IN_SEASON)).toBe(0);
  });

  it('needs no location: it reads the bells and the calendar only', () => {
    setBellEnabled('eid', true);

    expect(() => seasonalSlotsUsed(IN_SEASON)).not.toThrow();
  });
});
