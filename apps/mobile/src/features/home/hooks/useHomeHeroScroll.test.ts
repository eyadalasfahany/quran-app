import { HERO_PIN_TRANSLATE_MAX } from './home-hero-motion';
import { homeHeroParallax } from './useHomeHeroScroll';

describe('homeHeroParallax', () => {
  it('keeps the pinned hero still when Reduce Motion is on', () => {
    expect(homeHeroParallax(200, true)).toEqual({ translateY: 0 });
  });

  it('drifts the pinned hero up slowly as cards scroll over it', () => {
    expect(homeHeroParallax(0, false)).toEqual({ translateY: 0 });
    expect(homeHeroParallax(80, false).translateY).toBeCloseTo(HERO_PIN_TRANSLATE_MAX * (80 / 220), 4);
    expect(homeHeroParallax(220, false)).toEqual({ translateY: HERO_PIN_TRANSLATE_MAX });
    expect(homeHeroParallax(900, false)).toEqual({ translateY: HERO_PIN_TRANSLATE_MAX });
  });
});
