import { withAlpha } from './with-alpha';

describe('withAlpha', () => {
  it('writes a hex colour at the alpha as rgba', () => {
    expect(withAlpha('#ffffff', 0.5)).toBe('rgba(255, 255, 255, 0.5)');
    expect(withAlpha('#0e1715', 0)).toBe('rgba(14, 23, 21, 0)');
  });

  it('rejects anything that is not #rrggbb', () => {
    expect(() => withAlpha('#fff', 1)).toThrow('#rrggbb');
    expect(() => withAlpha('red', 1)).toThrow('#rrggbb');
  });
});
