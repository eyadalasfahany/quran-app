import { shouldOfferMushaf } from './offer-rule';

// Riwayah keys are the mushaf keys only; no catalogue text is used here.
const base = { installed: false, running: false, declined: false };

describe('shouldOfferMushaf', () => {
  it.each(['warsh', 'qalun', 'shubah'])('offers a %s mushaf that is not installed, running or declined', (riwayahKey) => {
    expect(shouldOfferMushaf({ ...base, riwayahKey })).toBe(true);
  });

  it('never offers Hafs', () => {
    expect(shouldOfferMushaf({ ...base, riwayahKey: 'hafs' })).toBe(false);
  });

  it('never offers al-Duri, which is hidden', () => {
    expect(shouldOfferMushaf({ ...base, riwayahKey: 'duri' })).toBe(false);
  });

  it('never offers an unknown key or no key', () => {
    expect(shouldOfferMushaf({ ...base, riwayahKey: 'FIXTURE key' })).toBe(false);
    expect(shouldOfferMushaf({ ...base, riwayahKey: null })).toBe(false);
  });

  it('does not offer an installed, running or declined mushaf', () => {
    expect(shouldOfferMushaf({ ...base, installed: true, riwayahKey: 'warsh' })).toBe(false);
    expect(shouldOfferMushaf({ ...base, running: true, riwayahKey: 'warsh' })).toBe(false);
    expect(shouldOfferMushaf({ ...base, declined: true, riwayahKey: 'warsh' })).toBe(false);
  });
});
