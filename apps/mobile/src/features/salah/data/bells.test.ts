import { storage, storageKeys } from '../../../core/storage/mmkv';
import { BELL_PRAYERS, bellNameKey, getBellEnabled, isBellUnset, SEASONAL_BELLS, setBellEnabled } from './bells';

describe('salah bells', () => {
  beforeEach(() => {
    for (const key of [
      storageKeys.salah.bellFajr,
      storageKeys.salah.bellDhuhr,
      storageKeys.salah.bellAsr,
      storageKeys.salah.bellMaghrib,
      storageKeys.salah.bellIsha,
    ]) {
      storage.remove(key);
    }
  });

  it('defaults every prayer bell to off', () => {
    expect(getBellEnabled('fajr')).toBe(false);
    expect(getBellEnabled('dhuhr')).toBe(false);
    expect(getBellEnabled('asr')).toBe(false);
    expect(getBellEnabled('maghrib')).toBe(false);
    expect(getBellEnabled('isha')).toBe(false);
  });

  it('persists a toggle per prayer', () => {
    setBellEnabled('maghrib', true);

    expect(getBellEnabled('maghrib')).toBe(true);
    expect(getBellEnabled('isha')).toBe(false);
  });

  it('turns a bell back off', () => {
    setBellEnabled('fajr', true);
    setBellEnabled('fajr', false);

    expect(getBellEnabled('fajr')).toBe(false);
  });

  it('reads a bell the user has never set as unset', () => {
    expect(isBellUnset('isha')).toBe(true);
  });

  it('reads a bell turned on as set', () => {
    setBellEnabled('isha', true);

    expect(isBellUnset('isha')).toBe(false);
  });

  it('reads an explicit off as set, so it is never overwritten', () => {
    setBellEnabled('isha', false);

    expect(isBellUnset('isha')).toBe(false);
    expect(getBellEnabled('isha')).toBe(false);
  });

  // ADR 0150: the seasonal bells are off until the user turns them on, and are not prayers.
  describe('seasonal bells', () => {
    beforeEach(() => {
      for (const key of [
        storageKeys.salah.bellTaraweeh,
        storageKeys.salah.bellZakatFitr,
        storageKeys.salah.bellEid,
        storageKeys.salah.bellLastThird,
      ]) {
        storage.remove(key);
      }
    });

    it('defaults every seasonal bell to off, and lists them apart from the prayers', () => {
      expect(SEASONAL_BELLS).toEqual(['taraweeh', 'zakatFitr', 'eid', 'lastThird']);
      expect(BELL_PRAYERS).toHaveLength(5);
      for (const bell of SEASONAL_BELLS) {
        expect(getBellEnabled(bell)).toBe(false);
        expect(isBellUnset(bell)).toBe(true);
      }
    });

    it('persists a seasonal bell under its own key', () => {
      setBellEnabled('lastThird', true);

      expect(storage.getBoolean(storageKeys.salah.bellLastThird)).toBe(true);
      expect(getBellEnabled('taraweeh')).toBe(false);
    });

    it('names each bell with the i18n key of its row, so the Salah row, Settings and the hub agree', () => {
      expect(bellNameKey('fajr')).toBe('home.salah.fajr');
      expect(bellNameKey('taraweeh')).toBe('salah.seasonal.taraweeh.name');
      expect(bellNameKey('zakatFitr')).toBe('salah.seasonal.zakatFitr.name');
      expect(bellNameKey('eid')).toBe('salah.seasonal.eid.name');
      expect(bellNameKey('lastThird')).toBe('salah.seasonal.lastThird.name');
    });
  });
});
