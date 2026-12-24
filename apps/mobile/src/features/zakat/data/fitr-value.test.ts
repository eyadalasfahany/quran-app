import { announcedFitrValue, readFitrValue, saveFitrValue } from './fitr-value';

describe('announcedFitrValue', () => {
  it('gives the Dar al-Ifta minimum in pounds, for wheat only', () => {
    expect(announcedFitrValue('EGP', 'egypt', 'wheat')).toBe(35);
    expect(announcedFitrValue('EGP', 'hanafi', 'wheat')).toBe(35);
    expect(announcedFitrValue('EGP', 'hanafi', 'other')).toBeNull();
    // Dar al-Ifta has no food choice, so a choice left over from Hanafi changes nothing.
    expect(announcedFitrValue('EGP', 'egypt', 'other')).toBe(35);
  });

  it('gives none for a currency with no announced value', () => {
    expect(announcedFitrValue('SAR', 'hanafi', 'wheat')).toBeNull();
  });
});

describe('the typed value', () => {
  it('is remembered for its own currency, and forgotten when cleared', () => {
    saveFitrValue('EGP', '٥٠');
    expect(readFitrValue('EGP')).toBe('٥٠');
    expect(readFitrValue('SAR')).toBeNull();

    saveFitrValue('EGP', '');
    expect(readFitrValue('EGP')).toBeNull();
  });
});
