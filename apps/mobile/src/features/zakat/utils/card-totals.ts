import { goldValue } from '../data/compute';
import { KARATS, type ZakatForm } from '../data/form';
import type { MadhhabRules } from '../data/types';

import { parseAmount } from './parse-amount';

/** Gold and silver per gram in the chosen currency, or null with no price. */
export type GramRates = { gold: number; silver: number } | null;

/**
 * The figures on the cards, from the typed text and the per-gram prices. Gold uses compute's own purity rule (goldValue),
 * so a card total never disagrees with the summary. Every figure is 0 without a price.
 */
export function cardTotals(form: ZakatForm, rules: MadhhabRules | null, gram: GramRates) {
  const purity = rules?.purity ?? 'pureMetal';
  const goldRows = KARATS.map((karat) =>
    gram === null ? 0 : goldValue(karat, parseAmount(form.gold[karat]), purity, gram.gold),
  );
  return {
    goldRows,
    gold: goldRows.reduce((sum, value) => sum + value, 0),
    silver: gram === null ? 0 : parseAmount(form.silver) * gram.silver,
    cash: parseAmount(form.cash),
    shares: parseAmount(form.sharesTrading) + parseAmount(form.sharesLongTerm),
    property: parseAmount(form.tradeProperty),
    goods: parseAmount(form.tradeGoods),
    owed: parseAmount(form.owedExpected) + parseAmount(form.owedInsolvent) + parseAmount(form.owedDenied),
    debts: parseAmount(form.debtsDueThisYear) + parseAmount(form.debtsDeferred),
  };
}
