const ARABIC_DIGITS = '٠١٢٣٤٥٦٧٨٩';
const PERSIAN_DIGITS = '۰۱۲۳۴۵۶۷۸۹';

/**
 * Reads a typed amount: Arabic-Indic or Persian digits, «٫» or "." as the decimal point, and «٬», "," or spaces as group
 * separators. Anything that is not a number gives 0, so an empty field adds nothing.
 */
export function parseAmount(text: string): number {
  const latin = text
    .replace(/[٠-٩]/g, (digit) => String(ARABIC_DIGITS.indexOf(digit)))
    .replace(/[۰-۹]/g, (digit) => String(PERSIAN_DIGITS.indexOf(digit)))
    .replace(/[٫]/g, '.')
    .replace(/[٬,\s]/g, '');
  if (!/^\d*\.?\d*$/.test(latin) || !/\d/.test(latin)) {
    return 0;
  }
  return Number(latin);
}
