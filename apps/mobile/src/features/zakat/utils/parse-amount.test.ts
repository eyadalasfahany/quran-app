import { parseAmount } from './parse-amount';

describe('parseAmount', () => {
  it('reads Arabic-Indic digits with the Arabic decimal separator', () => {
    expect(parseAmount('١٢٫٥')).toBe(12.5);
  });

  it('ignores the Arabic thousands separator', () => {
    expect(parseAmount('١٬٠٠٠')).toBe(1000);
  });

  it('reads a Latin decimal point and drops commas', () => {
    expect(parseAmount('1,000.5')).toBe(1000.5);
  });

  it('reads Persian digits', () => {
    expect(parseAmount('۱۲٫۵')).toBe(12.5);
  });

  it('treats spaces as group separators', () => {
    expect(parseAmount('60 000')).toBe(60000);
  });

  it('gives 0 for text that is not a number', () => {
    expect(parseAmount('abc')).toBe(0);
  });

  it('gives 0 for an empty field', () => {
    expect(parseAmount('')).toBe(0);
  });

  it('gives 0 for a lone decimal point or two decimal points', () => {
    expect(parseAmount('.')).toBe(0);
    expect(parseAmount('1.2.3')).toBe(0);
  });
});
