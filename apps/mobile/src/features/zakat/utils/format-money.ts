import { formatNumber, type Locale } from '@/core/i18n';
import { arabizeDigits } from '@/core/i18n/numbers';

/** A money figure in whole units (rounded here, never earlier), e.g. «٦٠٬٠٠٠». Grouped in Latin, then arabized. */
export function formatAmount(value: number, locale: Locale): string {
  const sign = value < 0 ? '-' : '';
  const grouped = String(Math.round(Math.abs(value))).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  if (locale === 'ar') {
    return sign + arabizeDigits(grouped).replace(/,/g, '٬');
  }
  return sign + grouped;
}

/** Grams to two decimals. */
export function formatGrams(value: number, locale: Locale): string {
  return formatNumber(Number(value.toFixed(2)), locale);
}

/** The unit after a figure: the Egyptian pound reads ج.م in Arabic, every other currency shows its code. */
export function currencyUnit(code: string, locale: Locale): string {
  return code === 'EGP' && locale === 'ar' ? 'ج.م' : code;
}
