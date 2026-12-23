import { RULES } from './rules';
import type { Madhhab, RuleId } from './types';

const MADHHABS: Madhhab[] = ['egypt', 'hanafi', 'maliki', 'shafii', 'hanbali'];

const RULE_IDS: RuleId[] = [
  'nisabBasis',
  'combineGoldSilver',
  'wornJewellery',
  'purity',
  'debtDeduction',
  'deductDeferredDebts',
  'owedExpected',
  'owedInsolvent',
  'owedDenied',
  'sharesLongTerm',
  'tradeGoods',
  'tradeProperty',
];

const ALLOWED: Record<RuleId, readonly unknown[]> = {
  nisabBasis: ['gold', 'silver', 'lower', 'unsettled'],
  combineGoldSilver: [true, false, 'unsettled'],
  wornJewellery: ['counts', 'exempt', 'unsettled'],
  purity: ['pureMetal', 'fullWeightIfMostlyGold', 'unsettled'],
  debtDeduction: ['all', 'none', 'cashOnly', 'unsettled'],
  deductDeferredDebts: [true, false, 'unsettled'],
  owedExpected: ['now', 'later', 'unsettled'],
  owedInsolvent: ['now', 'later', 'none', 'unsettled'],
  owedDenied: ['now', 'later', 'none', 'unsettled'],
  sharesLongTerm: ['marketValue', 'later', 'exempt', 'unsettled'],
  tradeGoods: ['now', 'byTraderKind', 'unsettled'],
  tradeProperty: ['now', 'later', 'byTraderKind', 'unsettled'],
};

describe('RULES: shape', () => {
  it('matches the committed snapshot (any value or page edit shows here)', () => {
    expect(RULES).toMatchSnapshot();
  });

  it.each(MADHHABS)('%s has a value for every rule', (m) => {
    for (const id of RULE_IDS) {
      expect(RULES[m][id]).toBeDefined();
    }
  });

  it.each(MADHHABS)('%s: every rule value is an allowed literal', (m) => {
    for (const id of RULE_IDS) {
      expect(ALLOWED[id]).toContain(RULES[m][id]);
    }
  });

  it.each(MADHHABS)('%s: every rule that is not unsettled has a citation', (m) => {
    for (const id of RULE_IDS) {
      if (RULES[m][id] !== 'unsettled') {
        expect(RULES[m].citations[id]).toBeDefined();
      }
    }
  });

  it.each(MADHHABS)('%s: owedLaterYears is a literal and the gold nisab is positive', (m) => {
    expect(['one', 'all']).toContain(RULES[m].owedLaterYears);
    expect(RULES[m].nisabGrams.gold).toBeGreaterThan(0);
  });
});

describe('RULES: values from the rulings file', () => {
  it('hanafi', () => {
    const r = RULES.hanafi;
    expect(r.nisabBasis).toBe('lower');
    expect(r.combineGoldSilver).toBe(true);
    expect(r.wornJewellery).toBe('counts');
    expect(r.purity).toBe('fullWeightIfMostlyGold');
    expect(r.debtDeduction).toBe('all');
    expect(r.deductDeferredDebts).toBe(true);
    expect(r.owedExpected).toBe('later');
    expect(r.owedInsolvent).toBe('later');
    expect(r.owedDenied).toBe('none');
    expect(r.owedLaterYears).toBe('all');
    expect(r.sharesLongTerm).toBe('marketValue');
    expect(r.tradeGoods).toBe('now');
    expect(r.tradeProperty).toBe('now');
    expect(r.nisabGrams).toEqual({ gold: 85, silver: 595 });
    expect(r.citations.owedDenied).toEqual({ book: 'zuhayli', volume: 3, page: 1795 });
  });

  it('maliki', () => {
    const r = RULES.maliki;
    expect(r.nisabBasis).toBe('lower');
    expect(r.wornJewellery).toBe('exempt');
    expect(r.purity).toBe('pureMetal');
    expect(r.debtDeduction).toBe('cashOnly');
    expect(r.deductDeferredDebts).toBe(true);
    expect(r.owedExpected).toBe('later');
    expect(r.owedInsolvent).toBe('later');
    expect(r.owedDenied).toBe('later');
    expect(r.owedLaterYears).toBe('one');
    expect(r.tradeGoods).toBe('byTraderKind');
    expect(r.tradeProperty).toBe('byTraderKind');
    expect(r.citations.debtDeduction).toEqual({ book: 'zuhayli', volume: 3, page: 1808 });
  });

  it('shafii', () => {
    const r = RULES.shafii;
    expect(r.nisabBasis).toBe('gold');
    expect(r.combineGoldSilver).toBe(false);
    expect(r.wornJewellery).toBe('exempt');
    expect(r.purity).toBe('pureMetal');
    expect(r.debtDeduction).toBe('none');
    expect(r.deductDeferredDebts).toBe(false);
    expect(r.owedExpected).toBe('now');
    expect(r.owedInsolvent).toBe('later');
    expect(r.owedDenied).toBe('later');
    expect(r.owedLaterYears).toBe('all');
    expect(r.tradeGoods).toBe('now');
    expect(r.citations.deductDeferredDebts).toEqual(r.citations.debtDeduction);
  });

  it('hanbali', () => {
    const r = RULES.hanbali;
    expect(r.nisabBasis).toBe('lower');
    expect(r.wornJewellery).toBe('exempt');
    expect(r.debtDeduction).toBe('all');
    expect(r.deductDeferredDebts).toBe('unsettled');
    expect(r.owedExpected).toBe('later');
    expect(r.owedDenied).toBe('later');
    expect(r.owedLaterYears).toBe('all');
  });

  it('egypt', () => {
    const r = RULES.egypt;
    expect(r.nisabBasis).toBe('gold');
    expect(r.combineGoldSilver).toBe(true);
    expect(r.wornJewellery).toBe('exempt');
    expect(r.purity).toBe('pureMetal');
    expect(r.debtDeduction).toBe('all');
    expect(r.deductDeferredDebts).toBe('unsettled');
    expect(r.owedExpected).toBe('later');
    expect(r.owedInsolvent).toBe('later');
    expect(r.owedDenied).toBe('unsettled');
    expect(r.owedLaterYears).toBe('one');
    expect(r.sharesLongTerm).toBe('exempt');
    expect(r.tradeGoods).toBe('byTraderKind');
    expect(r.tradeProperty).toBe('later');
    expect(r.nisabGrams).toEqual({ gold: 74.375, silver: null });
    expect(r.citations.nisabBasis).toEqual({
      book: 'daralifta',
      fatwa: 8848,
      url: 'https://www.dar-alifta.org/ar/fatwa/details/22484',
    });
    expect(r.citations.combineGoldSilver).toEqual({
      book: 'daralifta',
      fatwa: 3171,
      url: 'https://www.dar-alifta.org/ar/fatwa/details/12328',
    });
    expect(r.citations.deductDeferredDebts).toBeUndefined();
    expect(r.citations.owedDenied).toBeUndefined();
  });
});

describe('RULES: tradeProperty', () => {
  it.each(['hanafi', 'maliki', 'shafii', 'hanbali'] as const)('%s: equals tradeGoods, with its citation', (m) => {
    expect(RULES[m].tradeProperty).toBe(RULES[m].tradeGoods);
    expect(RULES[m].citations.tradeProperty).toEqual(RULES[m].citations.tradeGoods);
  });
});
