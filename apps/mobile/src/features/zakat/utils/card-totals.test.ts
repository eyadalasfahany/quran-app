import { EMPTY_FORM, KARATS } from '../data/form';
import { RULES } from '../data/rules';

import { cardTotals } from './card-totals';

const gram = { gold: 100, silver: 1 };

describe('cardTotals', () => {
  it('is zero for every card without a price', () => {
    const form = { ...EMPTY_FORM, cash: '1000', silver: '10' };
    const totals = cardTotals(form, RULES.hanafi, null);
    expect(totals.gold).toBe(0);
    expect(totals.silver).toBe(0);
    expect(totals.cash).toBe(1000);
  });

  it('values gold by karat with the madhhab purity rule, as computeZakat does', () => {
    const form = { ...EMPTY_FORM, gold: { ...EMPTY_FORM.gold, 24: '1', 21: '1' } };
    // Pure gold counts at karat/24. Under fullWeightIfMostlyGold, 21 counts at its full weight.
    const totals = cardTotals(form, RULES.hanafi, gram);
    const fullWeight = RULES.hanafi.purity === 'fullWeightIfMostlyGold';
    expect(totals.goldRows[KARATS.indexOf(24)]).toBe(100);
    expect(totals.goldRows[KARATS.indexOf(21)]).toBe(fullWeight ? 100 : (21 / 24) * 100);
    expect(totals.gold).toBe(totals.goldRows.reduce((sum, value) => sum + value, 0));
  });

  it('sums each amount card from its fields', () => {
    const form = {
      ...EMPTY_FORM,
      sharesTrading: '1',
      sharesLongTerm: '2',
      owedExpected: '3',
      owedInsolvent: '4',
      owedDenied: '5',
      debtsDueThisYear: '6',
      debtsDeferred: '7',
      tradeProperty: '8',
      tradeGoods: '9',
    };
    const totals = cardTotals(form, RULES.hanafi, gram);
    expect(totals.shares).toBe(3);
    expect(totals.owed).toBe(12);
    expect(totals.debts).toBe(13);
    expect(totals.property).toBe(8);
    expect(totals.goods).toBe(9);
  });

  it('values silver at the silver rate', () => {
    expect(cardTotals({ ...EMPTY_FORM, silver: '50' }, RULES.hanafi, gram).silver).toBe(50);
  });
});
