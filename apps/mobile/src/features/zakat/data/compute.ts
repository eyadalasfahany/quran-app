import { RULES } from './rules';
import type { Karat, LineItem, Madhhab, MadhhabRules, PriceSnapshot, ZakatInputs, ZakatResult } from './types';

/** Zakat on money and trade wealth: 2.5%. */
const ZAKAT_RATE = 0.025;

type Bucket = 'now' | 'later' | 'excluded' | 'unsettled';
type Nisab = { basis: 'gold' | 'silver'; amount: number };

/** Pure metal in the currency; 21k and 18k at full weight under fullWeightIfMostlyGold. */
export function goldValue(karat: Karat, grams: number, purity: MadhhabRules['purity'], perGram: number): number {
  const fullWeight = purity === 'fullWeightIfMostlyGold' && karat >= 13;
  return (fullWeight ? grams : (grams * karat) / 24) * perGram;
}

/** Trade rules: 'byTraderKind' is 'now' for an active trader, dueLater for one who holds for a better price. */
function tradeBucket(rule: 'now' | 'later' | 'byTraderKind' | 'unsettled', holding: boolean): Bucket {
  if (rule === 'unsettled') return 'unsettled';
  if (rule === 'later' || (rule === 'byTraderKind' && holding)) return 'later';
  return 'now';
}

/** The madhhab's nisab for cash and trade wealth; null when a price or the silver grams are missing. */
function nisabByBasis(basis: MadhhabRules['nisabBasis'], gold: Nisab | null, silver: Nisab | null): Nisab | null {
  if (basis === 'gold') return gold;
  if (basis === 'silver') return silver;
  if (basis === 'lower' && gold && silver) return silver.amount < gold.amount ? silver : gold;
  return null;
}

export function computeZakat(
  inputs: ZakatInputs,
  madhhab: Madhhab,
  prices: PriceSnapshot | null,
  currency: string,
): ZakatResult {
  const rules = RULES[madhhab];
  const dueLater: LineItem[] = [];
  const excluded: LineItem[] = [];
  const unsettled: LineItem[] = [];

  // A missing rate falls back to USD (the metal prices are in USD); no prices means no metal values.
  const rate = currency === 'USD' ? 1 : prices?.usdRates[currency];
  const currencyFallback = prices !== null && rate === undefined;
  const fx = rate ?? 1;
  const goldPer = prices ? prices.goldUsdPerGram * fx : 0;
  const silverPer = prices ? prices.silverUsdPerGram * fx : 0;

  let goldNow = 0;
  let silverNow = 0;
  let wornGold = 0;
  let wornSilver = 0;
  let purityGold = 0;
  for (const row of inputs.gold) {
    if (row.worn && rules.wornJewellery === 'exempt') continue;
    const value = goldValue(row.karat, row.grams, rules.purity, goldPer);
    if (row.worn && rules.wornJewellery === 'unsettled') wornGold += value;
    else if (rules.purity === 'unsettled') purityGold += value;
    else goldNow += value;
  }
  for (const row of inputs.silver) {
    if (row.worn && rules.wornJewellery === 'exempt') continue;
    const value = row.grams * silverPer;
    if (row.worn && rules.wornJewellery === 'unsettled') wornSilver += value;
    else silverNow += value;
  }

  let moneyNow = inputs.cash + inputs.sharesTrading;
  // Zero amounts are left out; 'now' adds to the money pool.
  const place = (bucket: Bucket, item: LineItem) => {
    if (item.amount <= 0) return;
    if (bucket === 'now') moneyNow += item.amount;
    else if (bucket === 'later') dueLater.push(item);
    else if (bucket === 'excluded') excluded.push(item);
    else unsettled.push(item);
  };

  place('unsettled', { input: 'gold', amount: wornGold, rule: 'wornJewellery' });
  place('unsettled', { input: 'silver', amount: wornSilver, rule: 'wornJewellery' });
  place('unsettled', { input: 'gold', amount: purityGold, rule: 'purity' });

  const sharesBucket = {
    marketValue: 'now',
    later: 'later',
    exempt: 'excluded',
    unsettled: 'unsettled',
  } as const;
  place(sharesBucket[rules.sharesLongTerm], {
    input: 'sharesLongTerm',
    amount: inputs.sharesLongTerm,
    rule: 'sharesLongTerm',
  });

  const holding = inputs.traderKind === 'holding';
  for (const [input, rule] of [
    ['tradeGoods', rules.tradeGoods],
    ['tradeProperty', rules.tradeProperty],
  ] as const) {
    const bucket = tradeBucket(rule, holding);
    place(bucket, {
      input,
      amount: inputs[input],
      rule: input,
      years: bucket === 'later' ? 'one' : undefined,
    });
  }

  for (const input of ['owedExpected', 'owedInsolvent', 'owedDenied'] as const) {
    const value = rules[input];
    const bucket: Bucket = value === 'none' ? 'excluded' : value;
    place(bucket, {
      input,
      amount: inputs[input],
      rule: input,
      years: bucket === 'later' ? rules.owedLaterYears : undefined,
    });
  }

  // Debts: deferred debts only where the rule says so (none of them when no debt is deducted).
  let deduction = 0;
  if (rules.debtDeduction !== 'none' && rules.deductDeferredDebts === 'unsettled') {
    place('unsettled', { input: 'debtsDeferred', amount: inputs.debtsDeferred, rule: 'deductDeferredDebts' });
  }
  const deferredDeducted =
    (rules.debtDeduction === 'all' || rules.debtDeduction === 'cashOnly') && rules.deductDeferredDebts === true
      ? inputs.debtsDeferred
      : 0;
  if (rules.debtDeduction === 'all') {
    deduction = inputs.debtsDueThisYear + deferredDeducted;
  } else if (rules.debtDeduction === 'cashOnly') {
    deduction = Math.min(inputs.debtsDueThisYear + deferredDeducted, inputs.cash + goldNow + silverNow);
  } else if (rules.debtDeduction === 'unsettled') {
    place('unsettled', { input: 'debtsDueThisYear', amount: inputs.debtsDueThisYear, rule: 'debtDeduction' });
  }

  const totalAssets = moneyNow + goldNow + silverNow;
  const goldNisab: Nisab | null = prices ? { basis: 'gold', amount: rules.nisabGrams.gold * goldPer } : null;
  const silverNisab: Nisab | null =
    prices && rules.nisabGrams.silver !== null ? { basis: 'silver', amount: rules.nisabGrams.silver * silverPer } : null;
  const moneyNisab = nisabByBasis(rules.nisabBasis, goldNisab, silverNisab);
  const nisabUnsettled = rules.nisabBasis === 'unsettled';

  if (rules.combineGoldSilver === 'unsettled') {
    // Gold with silver is unsettled: keep metals off the money pool and off each other.
    if (goldNow > 0) unsettled.push({ input: 'gold', amount: goldNow, rule: 'combineGoldSilver' });
    if (silverNow > 0) unsettled.push({ input: 'silver', amount: silverNow, rule: 'combineGoldSilver' });
  }

  // Pools: one combined pool; gold, silver and money on their own; or money only when combining is unsettled.
  type Pool = { input: LineItem['input']; amount: number; nisab: Nisab | null };
  const pools: Pool[] =
    rules.combineGoldSilver === true
      ? [{ input: 'cash', amount: Math.max(0, totalAssets - deduction), nisab: moneyNisab }]
      : rules.combineGoldSilver === false
        ? [
            { input: 'gold', amount: goldNow, nisab: goldNisab },
            { input: 'silver', amount: silverNow, nisab: silverNisab },
            { input: 'cash', amount: Math.max(0, moneyNow - deduction), nisab: moneyNisab },
          ]
        : [{ input: 'cash', amount: Math.max(0, moneyNow - deduction), nisab: moneyNisab }];

  let zakatable = 0;
  let anyReach = false;
  let reachUnknown = false;
  if (prices) {
    for (const pool of pools) {
      if (pool.amount <= 0) continue;
      if (nisabUnsettled) {
        // Nisab basis unsettled: nothing is due; the counted amount is shown as unsettled.
        place('unsettled', { input: pool.input, amount: pool.amount, rule: 'nisabBasis' });
        reachUnknown = true;
      } else if (!pool.nisab) {
        place('unsettled', { input: pool.input, amount: pool.amount, rule: 'nisabBasis' });
        reachUnknown = true;
      } else if (pool.amount >= pool.nisab.amount) {
        zakatable += pool.amount;
        anyReach = true;
      }
    }
  }

  const due = zakatable * ZAKAT_RATE;
  const hawlComplete = inputs.hawlComplete === true;
  return {
    currency: currencyFallback ? 'USD' : currency,
    currencyFallback,
    totalAssets,
    // Never more than is owned, so the UI cannot show more deducted than the total.
    deducted: Math.min(deduction, totalAssets),
    zakatable,
    nisab: prices === null || nisabUnsettled ? null : moneyNisab,
    reachesNisab: prices === null || reachUnknown ? null : anyReach,
    dueNow: hawlComplete ? due : 0,
    expectedAtHawl: hawlComplete ? 0 : due,
    dueLater,
    excluded,
    unsettled,
  };
}
