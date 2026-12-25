import { gradientStop } from './gradient-stop';

describe('gradientStop', () => {
  it('says the alpha of a translucent colour as the stop opacity', () => {
    expect(gradientStop('rgba(201, 169, 97, 0)').stopOpacity).toBe(0);
    expect(gradientStop('rgba(201, 169, 97, 0.35)').stopOpacity).toBeCloseTo(0.35, 2);
    expect(gradientStop('#f7f3ea00').stopOpacity).toBe(0);
  });

  it('keeps a solid colour solid', () => {
    expect(gradientStop('#c9a961')).toEqual({ stopColor: '#c9a961', stopOpacity: 1 });
  });
});
