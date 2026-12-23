/** A saved metal and currency price snapshot, camelCase, as the app keeps it. */
export type PriceSnapshot = {
  fetchedAt: string;
  goldUsdPerGram: number;
  silverUsdPerGram: number;
  usdRates: Record<string, number>;
};

/** 'egypt' = Dar al-Ifta al-Misriyya, first in the picker. */
export type Madhhab = 'egypt' | 'hanafi' | 'maliki' | 'shafii' | 'hanbali';

export type RuleId =
  | 'nisabBasis'
  | 'combineGoldSilver'
  | 'wornJewellery'
  | 'purity'
  | 'debtDeduction'
  | 'deductDeferredDebts'
  | 'owedExpected'
  | 'owedInsolvent'
  | 'owedDenied'
  | 'sharesLongTerm'
  | 'tradeGoods'
  | 'tradeProperty';

export type Citation =
  | { book: 'zuhayli' | 'jaziri' | 'qaradawi'; volume: number; page: number }
  | { book: 'daralifta'; fatwa: number; url: string };

export type MadhhabRules = {
  nisabBasis: 'gold' | 'silver' | 'lower' | 'unsettled'; // cash and trade wealth
  combineGoldSilver: boolean | 'unsettled';
  wornJewellery: 'counts' | 'exempt' | 'unsettled';
  purity: 'pureMetal' | 'fullWeightIfMostlyGold' | 'unsettled'; // Hanafi: 21k/18k at full weight
  debtDeduction: 'all' | 'none' | 'cashOnly' | 'unsettled';
  deductDeferredDebts: boolean | 'unsettled';
  owedExpected: 'now' | 'later' | 'unsettled';
  owedInsolvent: 'now' | 'later' | 'none' | 'unsettled'; // debtor admits, cannot pay
  owedDenied: 'now' | 'later' | 'none' | 'unsettled'; // debtor denies, no proof
  owedLaterYears: 'one' | 'all'; // Maliki: one year on receipt
  sharesLongTerm: 'marketValue' | 'later' | 'exempt' | 'unsettled';
  tradeGoods: 'now' | 'byTraderKind' | 'unsettled';
  tradeProperty: 'now' | 'later' | 'byTraderKind' | 'unsettled';
  nisabGrams: { gold: number; silver: number | null }; // null = silver unsettled
  // Partial: an 'unsettled' rule may have no citation.
  citations: Partial<Record<RuleId, Citation>>;
};

export type Karat = 24 | 21 | 18;

export type ZakatInputs = {
  cash: number;
  gold: { karat: Karat; grams: number; worn: boolean }[];
  silver: { grams: number; worn: boolean }[];
  sharesTrading: number;
  sharesLongTerm: number;
  tradeProperty: number;
  tradeGoods: number;
  traderKind: 'active' | 'holding';
  owedExpected: number;
  owedInsolvent: number;
  owedDenied: number;
  debtsDueThisYear: number;
  debtsDeferred: number;
  hawlComplete: boolean | null; // null = not answered
};

export type LineItem = { input: keyof ZakatInputs; amount: number; rule: RuleId; years?: 'one' | 'all' };

export type ZakatResult = {
  currency: string; // may be 'USD' if the picked one has no rate
  currencyFallback: boolean;
  totalAssets: number;
  deducted: number;
  zakatable: number;
  nisab: { basis: 'gold' | 'silver'; amount: number } | null; // null when no price
  reachesNisab: boolean | null;
  dueNow: number; // 0 unless hawlComplete === true
  expectedAtHawl: number; // the same figure while hawlComplete !== true
  dueLater: LineItem[]; // shown, not added to dueNow
  excluded: LineItem[]; // shown, not counted
  unsettled: LineItem[]; // shown, not added
};
