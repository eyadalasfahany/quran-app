import { EMPTY_FORM, buildInputs } from './form';

describe('buildInputs', () => {
  it('reads empty fields as zero', () => {
    const inputs = buildInputs(EMPTY_FORM);
    expect(inputs.cash).toBe(0);
    expect(inputs.gold.map((row) => row.grams)).toEqual([0, 0, 0]);
    expect(inputs.silver).toEqual([{ grams: 0, worn: false }]);
  });

  it('reads typed Arabic amounts and the worn switches', () => {
    const inputs = buildInputs({
      ...EMPTY_FORM,
      cash: '٦٠٬٠٠٠',
      gold: { 24: '١٠', 21: '١٠', 18: '' },
      goldWorn: { 24: false, 21: true, 18: false },
      silver: '١٠٠',
      silverWorn: true,
    });
    expect(inputs.cash).toBe(60000);
    expect(inputs.gold[1]).toEqual({ karat: 21, grams: 10, worn: true });
    expect(inputs.silver).toEqual([{ grams: 100, worn: true }]);
  });

  it('counts an unanswered trader choice as an active trader, and keeps the hawl answer', () => {
    expect(buildInputs({ ...EMPTY_FORM, hawlComplete: true }).traderKind).toBe('active');
    expect(buildInputs({ ...EMPTY_FORM, traderKind: 'holding' }).traderKind).toBe('holding');
    expect(buildInputs({ ...EMPTY_FORM, hawlComplete: true }).hawlComplete).toBe(true);
  });
});
