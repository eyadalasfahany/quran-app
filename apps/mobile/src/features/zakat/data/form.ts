import { parseAmount } from '../utils/parse-amount';

import type { Karat, ZakatInputs } from './types';

export const KARATS: readonly Karat[] = [24, 21, 18];

/** What the user has typed: text for every field, so a half-typed figure is kept as it is. Held in memory only. */
export type ZakatForm = {
  cash: string;
  gold: Record<Karat, string>;
  goldWorn: Record<Karat, boolean>;
  silver: string;
  silverWorn: boolean;
  sharesTrading: string;
  sharesLongTerm: string;
  tradeProperty: string;
  tradeGoods: string;
  /** null until the Maliki choice is made; it counts as an active trader then. */
  traderKind: 'active' | 'holding' | null;
  owedExpected: string;
  owedInsolvent: string;
  owedDenied: string;
  debtsDueThisYear: string;
  debtsDeferred: string;
  /** null = not answered yet. */
  hawlComplete: boolean | null;
};

export const EMPTY_FORM: ZakatForm = {
  cash: '',
  gold: { 24: '', 21: '', 18: '' },
  goldWorn: { 24: false, 21: false, 18: false },
  silver: '',
  silverWorn: false,
  sharesTrading: '',
  sharesLongTerm: '',
  tradeProperty: '',
  tradeGoods: '',
  traderKind: null,
  owedExpected: '',
  owedInsolvent: '',
  owedDenied: '',
  debtsDueThisYear: '',
  debtsDeferred: '',
  hawlComplete: null,
};

/** The calculator's inputs from what was typed. Empty or invalid text counts as 0. */
export function buildInputs(form: ZakatForm): ZakatInputs {
  return {
    cash: parseAmount(form.cash),
    gold: KARATS.map((karat) => ({ karat, grams: parseAmount(form.gold[karat]), worn: form.goldWorn[karat] })),
    silver: [{ grams: parseAmount(form.silver), worn: form.silverWorn }],
    sharesTrading: parseAmount(form.sharesTrading),
    sharesLongTerm: parseAmount(form.sharesLongTerm),
    tradeProperty: parseAmount(form.tradeProperty),
    tradeGoods: parseAmount(form.tradeGoods),
    traderKind: form.traderKind === 'holding' ? 'holding' : 'active',
    owedExpected: parseAmount(form.owedExpected),
    owedInsolvent: parseAmount(form.owedInsolvent),
    owedDenied: parseAmount(form.owedDenied),
    debtsDueThisYear: parseAmount(form.debtsDueThisYear),
    debtsDeferred: parseAmount(form.debtsDeferred),
    hawlComplete: form.hawlComplete,
  };
}
