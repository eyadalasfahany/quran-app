import { spokenList } from './spoken';

describe('spokenList', () => {
  it("joins the parts with the language's own comma, and leaves out the empty ones", () => {
    expect(spokenList(['النخلة', null, 'محجوزة'], 'ar')).toBe('النخلة، محجوزة');
    expect(spokenList(['Palm', undefined, '', 'taken'], 'en')).toBe('Palm, taken');
  });
});
