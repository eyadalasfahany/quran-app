import { homeHeroParallax } from './useHomeHeroScroll';

describe('homeHeroParallax', () => {
  it('keeps the hero fixed when Reduce Motion is on', () => {
    expect(homeHeroParallax(200, true)).toEqual({ opacity: 1, translateY: 0 });
  });

  it('fades and lifts the hero as the list scrolls', () => {
    expect(homeHeroParallax(0, false)).toEqual({ opacity: 1, translateY: 0 });
    expect(homeHeroParallax(60, false)).toEqual({ opacity: 0.775, translateY: -9 });
    expect(homeHeroParallax(120, false)).toEqual({ opacity: 0.55, translateY: -18 });
    expect(homeHeroParallax(160, false)).toEqual({ opacity: 0.55, translateY: -24 });
    expect(homeHeroParallax(300, false)).toEqual({ opacity: 0.55, translateY: -24 });
  });
});