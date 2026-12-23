import { computeZakat } from './compute';
import { RULES } from './rules';
import type { Madhhab, PriceSnapshot, ZakatInputs } from './types';

const GOLD = 100;
const SILVER = 1;
const prices: PriceSnapshot = {
  fetchedAt: '2026-12-21T00:00:00Z',
  goldUsdPerGram: GOLD,
  silverUsdPerGram: SILVER,
  usdRates: { USD: 1, EGP: 50 },
};

const MADHHABS: Madhhab[] = ['egypt', 'hanafi', 'maliki', 'shafii', 'hanbali'];

const base: ZakatInputs = {
  cash: 0,
  gold: [],
  silver: [],
  sharesTrading: 0,
  sharesLongTerm: 0,
  tradeProperty: 0,
  tradeGoods: 0,
  traderKind: 'active',
  owedExpected: 0,
  owedInsolvent: 0,
  owedDenied: 0,
  debtsDueThisYear: 0,
  debtsDeferred: 0,
  hawlComplete: true,
};

const input = (p: Partial<ZakatInputs>): ZakatInputs => ({ ...base, ...p });

/** The nisab the madhhab's own rules give at the test prices. */
function nisabOf(m: Madhhab): number {
  const r = RULES[m];
  const gold = r.nisabGrams.gold * GOLD;
  const silver = r.nisabGrams.silver === null ? null : r.nisabGrams.silver * SILVER;
  if (r.nisabBasis === 'gold') return gold;
  if (r.nisabBasis === 'silver') return silver as number;
  return Math.min(gold, silver as number);
}

describe.each(MADHHABS)('%s', (m) => {
  const r = RULES[m];
  const nisab = nisabOf(m);

  it('below the nisab: nothing zakatable, nothing due', () => {
    const res = computeZakat(input({ cash: nisab - 1 }), m, prices, 'USD');
    expect(res.zakatable).toBe(0);
    expect(res.reachesNisab).toBe(false);
    expect(res.dueNow).toBe(0);
  });

  it('at the nisab: due is 2.5% of the zakatable amount', () => {
    const res = computeZakat(input({ cash: nisab }), m, prices, 'USD');
    expect(res.nisab?.amount).toBeCloseTo(nisab);
    expect(res.reachesNisab).toBe(true);
    expect(res.zakatable).toBeCloseTo(nisab);
    expect(res.dueNow).toBeCloseTo(nisab * 0.025);
  });

  it('worn jewellery follows its rule', () => {
    const res = computeZakat(input({ gold: [{ karat: 24, grams: 100, worn: true }] }), m, prices, 'USD');
    if (r.wornJewellery === 'counts') {
      expect(res.totalAssets).toBe(100 * GOLD);
    } else if (r.wornJewellery === 'exempt') {
      expect(res.totalAssets).toBe(0);
      expect(res.unsettled.filter((u) => u.rule === 'wornJewellery')).toEqual([]);
    } else {
      expect(res.unsettled).toContainEqual({ input: 'gold', amount: 100 * GOLD, rule: 'wornJewellery' });
    }
  });

  it('21-karat 100 g counts as 100 g for fullWeightIfMostlyGold, otherwise as 87.5 g pure', () => {
    const res = computeZakat(input({ gold: [{ karat: 21, grams: 100, worn: false }] }), m, prices, 'USD');
    const grams = r.purity === 'fullWeightIfMostlyGold' ? 100 : 87.5;
    expect(res.totalAssets).toBeCloseTo(grams * GOLD);
  });

  it('debt deduction follows debtDeduction (review focus 2: debts above assets give zero)', () => {
    const res = computeZakat(input({ cash: 10000, debtsDueThisYear: 20000 }), m, prices, 'USD');
    // Deducted never exceeds what is owned (10000).
    const expected = { all: 10000, cashOnly: 10000, none: 0, unsettled: 0 }[r.debtDeduction];
    expect(res.deducted).toBe(expected);
    if (r.debtDeduction === 'none') {
      expect(res.zakatable).toBe(10000);
    } else {
      expect(res.zakatable).toBe(0);
      expect(res.dueNow).toBe(0);
    }
  });

  it('deferred debts are deducted only where deductDeferredDebts is true', () => {
    const res = computeZakat(input({ cash: 10000, debtsDeferred: 1000 }), m, prices, 'USD');
    if (r.debtDeduction === 'none' || r.deductDeferredDebts === false) {
      expect(res.deducted).toBe(0);
      expect(res.unsettled.filter((u) => u.rule === 'deductDeferredDebts')).toEqual([]);
    } else if (r.deductDeferredDebts === true) {
      expect(res.deducted).toBe(1000);
    } else {
      expect(res.deducted).toBe(0);
      expect(res.unsettled).toContainEqual({ input: 'debtsDeferred', amount: 1000, rule: 'deductDeferredDebts' });
    }
  });

  const owedCases = ['owedExpected', 'owedInsolvent', 'owedDenied'] as const;
  it.each(owedCases)('%s follows its rule', (field) => {
    const res = computeZakat(input({ cash: 10000, [field]: 1000 }), m, prices, 'USD');
    const value = r[field];
    if (value === 'now') {
      expect(res.totalAssets).toBe(11000);
      expect(res.dueLater).toEqual([]);
    } else if (value === 'later') {
      expect(res.totalAssets).toBe(10000);
      expect(res.dueLater).toEqual([{ input: field, amount: 1000, rule: field, years: r.owedLaterYears }]);
    } else if (value === 'none') {
      expect(res.totalAssets).toBe(10000);
      expect(res.excluded).toEqual([{ input: field, amount: 1000, rule: field }]);
    } else {
      expect(res.unsettled).toContainEqual({ input: field, amount: 1000, rule: field });
    }
  });

  it('shares held long term follow sharesLongTerm', () => {
    const res = computeZakat(input({ cash: 10000, sharesLongTerm: 1000 }), m, prices, 'USD');
    const v = r.sharesLongTerm;
    if (v === 'marketValue') expect(res.totalAssets).toBe(11000);
    if (v === 'later') expect(res.dueLater).toEqual([{ input: 'sharesLongTerm', amount: 1000, rule: 'sharesLongTerm' }]);
    if (v === 'exempt') expect(res.excluded).toEqual([{ input: 'sharesLongTerm', amount: 1000, rule: 'sharesLongTerm' }]);
    if (v === 'unsettled') expect(res.unsettled).toEqual([{ input: 'sharesLongTerm', amount: 1000, rule: 'sharesLongTerm' }]);
  });

  it('trade goods: a holding trader under byTraderKind goes to dueLater', () => {
    const holding = computeZakat(input({ cash: 10000, tradeGoods: 1000, traderKind: 'holding' }), m, prices, 'USD');
    const active = computeZakat(input({ cash: 10000, tradeGoods: 1000, traderKind: 'active' }), m, prices, 'USD');
    if (r.tradeGoods === 'now') {
      expect(holding.totalAssets).toBe(11000);
    } else if (r.tradeGoods === 'byTraderKind') {
      expect(holding.dueLater).toEqual([{ input: 'tradeGoods', amount: 1000, rule: 'tradeGoods', years: 'one' }]);
      expect(active.totalAssets).toBe(11000);
    }
  });

  it('trade property follows tradeProperty; later is dueLater for one year', () => {
    const res = computeZakat(input({ cash: 10000, tradeProperty: 1000, traderKind: 'active' }), m, prices, 'USD');
    if (r.tradeProperty === 'later') {
      expect(res.dueLater).toEqual([{ input: 'tradeProperty', amount: 1000, rule: 'tradeProperty', years: 'one' }]);
    } else if (r.tradeProperty === 'now' || r.tradeProperty === 'byTraderKind') {
      expect(res.totalAssets).toBe(11000);
    }
  });

  it('gold and silver are combined with cash only where combineGoldSilver allows it', () => {
    const res = computeZakat(input({ cash: 500, gold: [{ karat: 24, grams: 100, worn: false }] }), m, prices, 'USD');
    if (r.combineGoldSilver === false) {
      // Gold reaches its own nisab; the 500 of cash does not.
      expect(res.zakatable).toBe(100 * GOLD);
    } else if (r.combineGoldSilver === 'unsettled') {
      // Gold is not added to cash; 500 of cash is below the nisab.
      expect(res.zakatable).toBe(0);
      expect(res.unsettled).toContainEqual({ input: 'gold', amount: 100 * GOLD, rule: 'combineGoldSilver' });
    } else {
      expect(res.zakatable).toBe(10500);
    }
  });

  it('currency: a picked currency with a rate is used', () => {
    const res = computeZakat(input({ gold: [{ karat: 24, grams: 1, worn: false }] }), m, prices, 'EGP');
    expect(res.currency).toBe('EGP');
    expect(res.currencyFallback).toBe(false);
    expect(res.totalAssets).toBe(GOLD * 50);
  });

  it('review focus 3: a currency missing from the rates falls back to USD', () => {
    const res = computeZakat(input({ cash: 10000 }), m, prices, 'XYZ');
    expect(res.currencyFallback).toBe(true);
    expect(res.currency).toBe('USD');
  });

  it('no prices: no nisab, no reach, nothing due', () => {
    const res = computeZakat(input({ cash: 10000 }), m, null, 'USD');
    expect(res.nisab).toBeNull();
    expect(res.reachesNisab).toBeNull();
    expect(res.dueNow).toBe(0);
    expect(res.zakatable).toBe(0);
  });

  it('hawl not complete (null or false): due is expected, not due now', () => {
    for (const hawlComplete of [null, false]) {
      const res = computeZakat(input({ cash: 10000, hawlComplete }), m, prices, 'USD');
      expect(res.dueNow).toBe(0);
      expect(res.expectedAtHawl).toBeCloseTo(10000 * 0.025);
    }
  });

  it('hawl complete (true): due is now, nothing expected', () => {
    const res = computeZakat(input({ cash: 10000, hawlComplete: true }), m, prices, 'USD');
    expect(res.dueNow).toBeCloseTo(250);
    expect(res.expectedAtHawl).toBe(0);
  });
});

describe('currency and unsettled nisab basis', () => {
  it('USD picked with usdRates lacking USD: no fallback, USD used', () => {
    const noUsd: PriceSnapshot = { ...prices, usdRates: { EGP: 50 } };
    const res = computeZakat(input({ cash: 10000 }), 'hanafi', noUsd, 'USD');
    expect(res.currencyFallback).toBe(false);
    expect(res.currency).toBe('USD');
  });

  describe('nisab basis unsettled (test-local rule set)', () => {
    const original = RULES.hanafi;
    beforeEach(() => {
      RULES.hanafi = { ...original, nisabBasis: 'unsettled' };
    });
    afterEach(() => {
      RULES.hanafi = original;
    });

    it('nothing is due; the counted amount is one unsettled line; nisab and reach are null', () => {
      const res = computeZakat(input({ cash: 10000, hawlComplete: true }), 'hanafi', prices, 'USD');
      expect(res.nisab).toBeNull();
      expect(res.reachesNisab).toBeNull();
      expect(res.zakatable).toBe(0);
      expect(res.dueNow).toBe(0);
      expect(res.expectedAtHawl).toBe(0);
      expect(res.unsettled).toContainEqual({ input: 'cash', amount: 10000, rule: 'nisabBasis' });
    });
  });
});

describe('egypt: specific rules', () => {
  it('21-karat: 85 g of 21k is valued at 21k weight and counted with the money pool', () => {
    const gold = ((85 * 21) / 24) * 100;
    const res = computeZakat(input({ gold: [{ karat: 21, grams: 85, worn: false }] }), 'egypt', prices, 'USD');
    expect(res.nisab?.basis).toBe('gold');
    expect(res.totalAssets).toBeCloseTo(gold);
    expect(res.zakatable).toBeCloseTo(gold);
    expect(res.unsettled.filter((u) => u.rule === 'combineGoldSilver')).toEqual([]);
  });

  it('sharesLongTerm exempt: the principal goes to excluded, with the notice rule', () => {
    const res = computeZakat(input({ cash: 10000, sharesLongTerm: 1000 }), 'egypt', prices, 'USD');
    expect(res.excluded).toEqual([{ input: 'sharesLongTerm', amount: 1000, rule: 'sharesLongTerm' }]);
    expect(res.totalAssets).toBe(10000);
  });

  it('tradeProperty later: dueLater with one year', () => {
    const res = computeZakat(input({ cash: 10000, tradeProperty: 2000 }), 'egypt', prices, 'USD');
    expect(res.dueLater).toEqual([{ input: 'tradeProperty', amount: 2000, rule: 'tradeProperty', years: 'one' }]);
  });

  it('saved gold and silver are added to cash against the gold nisab', () => {
    const cash = 4000;
    const gold = 20 * GOLD;
    const silver = 2000;
    const res = computeZakat(
      input({ cash, gold: [{ karat: 24, grams: 20, worn: false }], silver: [{ grams: 2000, worn: false }] }),
      'egypt',
      prices,
      'USD',
    );
    expect(cash).toBeLessThan(RULES.egypt.nisabGrams.gold * GOLD);
    expect(gold).toBeLessThan(RULES.egypt.nisabGrams.gold * GOLD);
    expect(res.zakatable).toBeCloseTo(cash + gold + silver);
    expect(res.unsettled.filter((u) => u.rule === 'combineGoldSilver')).toEqual([]);
  });

  it('worn gold and silver stay exempt and are not added', () => {
    const res = computeZakat(
      input({ cash: 9000, gold: [{ karat: 24, grams: 10, worn: true }], silver: [{ grams: 10, worn: true }] }),
      'egypt',
      prices,
      'USD',
    );
    expect(res.zakatable).toBeCloseTo(9000);
    expect(res.totalAssets).toBe(9000);
  });

  it('owedDenied unsettled goes to unsettled', () => {
    const res = computeZakat(input({ cash: 10000, owedDenied: 500 }), 'egypt', prices, 'USD');
    expect(res.unsettled).toContainEqual({ input: 'owedDenied', amount: 500, rule: 'owedDenied' });
  });
});
