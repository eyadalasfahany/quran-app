import type { Madhhab } from './types';

/** What the household gives: wheat (the Hanafi half sa') or another staple (a full sa'). Only Hanafi offers the choice. */
export type FitrFood = 'wheat' | 'other';

/** ADR 0151 rules table; sources and quotes are in the ADR. Sa' in grams, and which options each madhhab allows. */
export const FITR_RULES: Record<Madhhab, { saGrams: number; valueAllowed: boolean; hasFoodChoice: boolean }> = {
  egypt: { saGrams: 2040, valueAllowed: true, hasFoodChoice: false },
  hanafi: { saGrams: 3800, valueAllowed: true, hasFoodChoice: true },
  maliki: { saGrams: 2751, valueAllowed: false, hasFoodChoice: false },
  shafii: { saGrams: 2751, valueAllowed: false, hasFoodChoice: false },
  hanbali: { saGrams: 2751, valueAllowed: false, hasFoodChoice: false },
};

export const FITR_PEOPLE_MIN = 1;
export const FITR_PEOPLE_MAX = 99;

export type FitrResult = {
  gramsPerPerson: number;
  totalGrams: number;
  /** The money total in the picked currency; null when the madhhab does not allow money or no value is typed. */
  totalValue: number | null;
};

/** The amount for the household: grams per person and in total, and the money total when money is allowed. */
export function computeFitr({
  madhhab,
  people,
  food,
  valuePerPerson,
}: {
  madhhab: Madhhab;
  people: number;
  food: FitrFood;
  valuePerPerson: number;
}): FitrResult {
  const rule = FITR_RULES[madhhab];
  const gramsPerPerson = rule.hasFoodChoice && food === 'wheat' ? rule.saGrams / 2 : rule.saGrams;
  const totalValue = rule.valueAllowed && valuePerPerson > 0 ? valuePerPerson * people : null;

  return { gramsPerPerson, totalGrams: gramsPerPerson * people, totalValue };
}
