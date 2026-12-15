/** Scroll range for pinned-hero parallax (px). */
export const HERO_SCROLL_PARALLAX_MAX = 220;

/**
 * The hero stays pinned behind the cards and drifts up slowly while they scroll over it.
 * At full range the pinned hero has moved by this many px (negative = up).
 */
export const HERO_PIN_TRANSLATE_MAX = -36;

/**
 * Shared translate for sky art + arc points + sun (one layer so markers stay on the stroke).
 * Mosque stays fixed outside that layer.
 */
export const HERO_LAYER_SKY_TRANSLATE_MAX = -14;

/** Idle sun orb pulse targets (Reduce Motion keeps rest values). */
export const SUN_ORB_OUTER_SCALE_MAX = 1.18;
export const SUN_ORB_MID_OPACITY_MIN = 0.35;
export const SUN_ORB_MID_OPACITY_MAX = 0.55;
export const SUN_ORB_CORE_SCALE_MAX = 1.06;
