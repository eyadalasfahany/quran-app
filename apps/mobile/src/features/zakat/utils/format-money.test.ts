import { formatAmount, formatGrams, currencyUnit } from './format-money';

describe('formatAmount', () => {
  it('groups thousands with the Arabic separator and Arabic digits in Arabic', () => {
    expect(formatAmount(60000, 'ar')).toBe('٦٠٬٠٠٠');
  });

  it('groups with commas and Latin digits in English', () => {
    expect(formatAmount(1234567, 'en')).toBe('1,234,567');
  });

  it('rounds to whole units at display only', () => {
    expect(formatAmount(5976.4, 'en')).toBe('5,976');
    expect(formatAmount(5976.6, 'en')).toBe('5,977');
  });

  it('keeps a minus sign for a negative figure', () => {
    expect(formatAmount(-3000, 'en')).toBe('-3,000');
  });
});

describe('formatGrams', () => {
  it('shows grams to two decimals', () => {
    expect(formatGrams(10, 'en')).toBe('10');
    expect(formatGrams(74.375, 'en')).toBe('74.38');
  });
});

describe('currencyUnit', () => {
  it('shows the Egyptian pound as ج.م in Arabic and as its code otherwise', () => {
    expect(currencyUnit('EGP', 'ar')).toBe('ج.م');
    expect(currencyUnit('EGP', 'en')).toBe('EGP');
    expect(currencyUnit('SAR', 'ar')).toBe('SAR');
  });
});
