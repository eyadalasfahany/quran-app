import { storage, storageKeys } from '@/core/storage/mmkv';

import { readLastReported, readReportPass, writeLastReported, writeReportPass } from './report-state';

describe('report state', () => {
  beforeEach(() => {
    storage.remove(storageKeys.usage.lastReported);
    storage.remove(storageKeys.usage.pass);
  });

  it('is empty until written', () => {
    expect(readLastReported()).toBeNull();
    expect(readReportPass()).toBeNull();
  });

  it('keeps the last settled day and the pass under the usage keys', () => {
    writeLastReported('2026-12-21');
    writeReportPass('PASS-FIXTURE-1');
    expect(storage.getString('usage.lastReported')).toBe('2026-12-21');
    expect(storage.getString('usage.pass')).toBe('PASS-FIXTURE-1');
    expect(readLastReported()).toBe('2026-12-21');
    expect(readReportPass()).toBe('PASS-FIXTURE-1');
  });

  it('reads a corrupt day as none', () => {
    storage.set(storageKeys.usage.lastReported, 'yesterday');
    expect(readLastReported()).toBeNull();
  });
});
