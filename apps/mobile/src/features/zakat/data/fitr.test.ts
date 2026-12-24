import { computeFitr, FITR_PEOPLE_MAX, FITR_PEOPLE_MIN, FITR_RULES } from './fitr';

describe('FITR_RULES', () => {
  it('has the sa\' weight and the options of each madhhab (ADR 0145)', () => {
    expect(FITR_RULES).toEqual({
      egypt: { saGrams: 2040, valueAllowed: true, hasFoodChoice: false },
      hanafi: { saGrams: 3800, valueAllowed: true, hasFoodChoice: true },
      maliki: { saGrams: 2751, valueAllowed: false, hasFoodChoice: false },
      shafii: { saGrams: 2751, valueAllowed: false, hasFoodChoice: false },
      hanbali: { saGrams: 2751, valueAllowed: false, hasFoodChoice: false },
    });
  });

  it('has a people range of 1 to 99', () => {
    expect(FITR_PEOPLE_MIN).toBe(1);
    expect(FITR_PEOPLE_MAX).toBe(99);
  });
});

describe('computeFitr', () => {
  const base = { people: 1, food: 'wheat' as const, valuePerPerson: 0 };

  it('gives a full sa\' per person for Dar al-Ifta', () => {
    expect(computeFitr({ ...base, madhhab: 'egypt', food: 'other' }).gramsPerPerson).toBe(2040);
  });

  it('gives half a sa\' of wheat for Hanafi, and a full sa\' for other Hanafi food', () => {
    expect(computeFitr({ ...base, madhhab: 'hanafi', food: 'wheat' }).gramsPerPerson).toBe(1900);
    expect(computeFitr({ ...base, madhhab: 'hanafi', food: 'other' }).gramsPerPerson).toBe(3800);
  });

  it('gives a full sa\' for Maliki, Shafi\'i and Hanbali, ignoring the food choice', () => {
    for (const madhhab of ['maliki', 'shafii', 'hanbali'] as const) {
      expect(computeFitr({ ...base, madhhab, food: 'wheat' }).gramsPerPerson).toBe(2751);
      expect(computeFitr({ ...base, madhhab, food: 'other' }).gramsPerPerson).toBe(2751);
    }
  });

  it('gives no money total when the value is zero or missing', () => {
    expect(computeFitr({ ...base, madhhab: 'hanafi', valuePerPerson: 0 }).totalValue).toBeNull();
    expect(computeFitr({ ...base, madhhab: 'hanafi', valuePerPerson: -5 }).totalValue).toBeNull();
  });

  it('multiplies the typed value by the people for Dar al-Ifta and Hanafi', () => {
    expect(computeFitr({ madhhab: 'egypt', people: 3, food: 'wheat', valuePerPerson: 50 }).totalValue).toBe(150);
    expect(computeFitr({ madhhab: 'hanafi', people: 4, food: 'other', valuePerPerson: 25 }).totalValue).toBe(100);
  });

  it('ignores the typed value for Maliki, Shafi\'i and Hanbali', () => {
    for (const madhhab of ['maliki', 'shafii', 'hanbali'] as const) {
      expect(computeFitr({ madhhab, people: 4, food: 'wheat', valuePerPerson: 50 }).totalValue).toBeNull();
    }
  });

  it('totals the grams for 4 people: Hanafi wheat 7600 g, Shafi\'i 11004 g', () => {
    expect(computeFitr({ ...base, madhhab: 'hanafi', food: 'wheat', people: 4 }).totalGrams).toBe(7600);
    expect(computeFitr({ ...base, madhhab: 'shafii', people: 4 }).totalGrams).toBe(11004);
  });
});
