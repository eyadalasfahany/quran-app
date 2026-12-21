import type { Madhhab, RuleId } from './types';

/** The picker's order: the Egyptian option first (developer, 21 Dec 2026). */
export const MADHHAB_ORDER: readonly Madhhab[] = ['egypt', 'hanafi', 'maliki', 'shafii', 'hanbali'];

/** The currencies the calculator offers, EGP first. */
export const CURRENCIES: readonly string[] = [
  'EGP', 'SAR', 'AED', 'KWD', 'QAR', 'BHD', 'OMR', 'JOD', 'USD', 'EUR', 'GBP', 'TRY', 'MYR', 'IDR', 'PKR',
];

export const DEFAULT_CURRENCY = 'EGP';

/** The bullets of each madhhab's notice, in order. The text is in ar.json / en.json under zakat.notice.<madhhab>.<ruleId>. */
export const NOTICE_RULES: Record<Madhhab, readonly RuleId[]> = {
  egypt: ['nisabBasis', 'combineGoldSilver', 'wornJewellery', 'debtDeduction', 'owedExpected', 'sharesLongTerm', 'tradeGoods'],
  hanafi: ['nisabBasis', 'combineGoldSilver', 'wornJewellery', 'debtDeduction', 'owedExpected'],
  maliki: ['nisabBasis', 'wornJewellery', 'debtDeduction', 'owedExpected', 'tradeGoods'],
  shafii: ['nisabBasis', 'combineGoldSilver', 'wornJewellery', 'debtDeduction', 'owedExpected', 'purity'],
  hanbali: ['nisabBasis', 'wornJewellery', 'debtDeduction', 'owedExpected', 'purity'],
};

/** The verbatim quotes under a madhhab's nisab bullet (keys under zakat.notice.quote). Egypt's fatwa quotes none. */
export const NISAB_QUOTES: Partial<Record<Madhhab, readonly string[]>> = {
  hanafi: ['zakat.notice.quote.zuhayli.p1872', 'zakat.notice.quote.zuhayli.p1821'],
  maliki: ['zakat.notice.quote.zuhayli.p1872', 'zakat.notice.quote.zuhayli.p1821'],
  shafii: [],
  hanbali: ['zakat.notice.quote.zuhayli.p1872', 'zakat.notice.quote.zuhayli.p1821'],
};

/** Madhhabs with a hawl note under the question (Dar al-Ifta's fatwas give none). */
export const HAWL_NOTE_MADHHABS: readonly Madhhab[] = ['hanafi', 'maliki', 'shafii', 'hanbali'];
