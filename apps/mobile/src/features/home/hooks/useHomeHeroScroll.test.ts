import { HERO_FADE_OPACITY_MIN, HERO_PIN_TRANSLATE_MAX } from './home-hero-motion';
import { homeHeroParallax } from './useHomeHeroScroll';

describe('homeHeroParallax', () => {
  it('keeps the fixed hero still when Reduce Motion is on', () => {
    expect(homeHeroParallax(200, true)).toEqual({ opacity: 1, translateY: 0 });
  });

  it('drifts and hides the hero as cards scroll over it', () => {
    expect(homeHeroParallax(0, false)).toEqual({ opacity: 1, translateY: 0 });
    const mid = homeHeroParallax(80, false);
    expect(mid.opacity).toBeCloseTo(0.5, 4);
    expect(mid.translateY).toBeCloseTo(HERO_PIN_TRANSLATE_MAX * (80 / 220), 4);
    expect(homeHeroParallax(160, false).opacity).toBe(HERO_FADE_OPACITY_MIN);
    expect(homeHeroParallax(220, false)).toEqual({ opacity: HERO_FADE_OPACITY_MIN, translateY: HERO_PIN_TRANSLATE_MAX });
  });
});
