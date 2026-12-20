/** The bead string's box (screens/, #Sibha, SibhaV2 frame): the 272 string plus its beads fit inside it. */
export const SIBHA_RING_SIZE = 300;
/** The smallest string a short or cramped window draws (ADR 0036). */
export const SIBHA_RING_MIN = 160;
/** The counter's height over its width: the bead box plus the imam bead, cap and tassel that hang below it. */
export const SIBHA_COUNTER_HEIGHT_RATIO = 380 / 300;
/** Beads on the string; the imam bead takes the one slot left at the bottom. */
export const SIBHA_BEAD_COUNT = 33;

/** The string's side for the space it is given: min(300, available), never under 160. Unmeasured (0) draws the frame size. */
export function sibhaRingSize(available: number): number {
  if (available <= 0) {
    return SIBHA_RING_SIZE;
  }
  return Math.round(Math.max(SIBHA_RING_MIN, Math.min(SIBHA_RING_SIZE, available)));
}

/** The most beads a string draws. A larger round (a custom target over 100) shares its counts out over 100 beads. */
export const SIBHA_MAX_BEADS = 100;

/**
 * The string for a round's target: `round` counts make one lap, drawn on `beads` beads. Up to 100 that is one bead per
 * count (33, 99, 100 or a custom target); a custom target over 100 draws 100 beads, each standing for round ÷ 100 counts.
 * No target keeps the classic 33-bead string, one count a bead.
 */
export function sibhaString(target: number | null): { beads: number; round: number } {
  if (target === null || target < 1) {
    return { beads: SIBHA_BEAD_COUNT, round: SIBHA_BEAD_COUNT };
  }
  return { beads: Math.min(target, SIBHA_MAX_BEADS), round: target };
}

/** Beads on the string for a round's target (sibhaString). */
export function sibhaBeadCount(target: number | null): number {
  return sibhaString(target).beads;
}

/**
 * The bead the count has reached on a string of `beads` beads whose lap is `round` counts: 0 before the first tap, then
 * 1 to `beads` each lap. With one count a bead (round = beads) every count moves one bead; with a longer round a bead
 * moves once its share of counts has started.
 */
export function sibhaFilledBeads(count: number, beads: number = SIBHA_BEAD_COUNT, round: number = beads): number {
  if (count <= 0) {
    return 0;
  }
  const place = ((count - 1) % round) + 1;
  return Math.min(beads, Math.ceil((place * beads) / round - 1e-9));
}

/** Laps finished before this count: 0 through the first round, 1 through the second, and so on. */
export function sibhaLap(count: number, round: number): number {
  return count <= 0 ? 0 : Math.floor((count - 1) / round);
}

/** The string circle's radius in the 300 box (screens/, #Sibha, SibhaV2): the beads sit on it. */
export const SIBHA_STRING_RADIUS = 136;
/** A bead's radius in the 300 box, and the counted (newest, jade) bead's, which is a little larger. */
export const SIBHA_BEAD_RADIUS = 11;
export const SIBHA_CURRENT_BEAD_RADIUS = 12.5;
/** Degrees kept clear on each side of the imam bead at the bottom (SibhaV2). The first bead sits at 90° − this. */
export const SIBHA_IMAM_CLEARANCE = 15;
export const SIBHA_BEAD_START = 90 - SIBHA_IMAM_CLEARANCE;
/** The one gap after the last counted bead, in bead steps (Figma: 15° against a 9.84° step on 33 beads). */
const GAP_IN_STEPS = 15 / (315 / 32);

/**
 * The string's spacing for `beads` beads, SVG convention (0 = right, 90 = straight down): the beads and the one gap
 * share the 330° the imam leaves free. `step` is the angle between beads, `gap` the extra angle after the last counted
 * one, and `radius` the bead radius in the 300 box, shrunk so more beads still fit side by side (never larger than 11).
 * At 33 beads this is Figma's string exactly: a 9.84° step, a 15° gap and 11 pt beads.
 */
export function sibhaStringSpacing(beads: number) {
  const step = (360 - 2 * SIBHA_IMAM_CLEARANCE) / (Math.max(beads, 1) - 1 + GAP_IN_STEPS);
  const classicStep = (360 - 2 * SIBHA_IMAM_CLEARANCE) / (SIBHA_BEAD_COUNT - 1 + GAP_IN_STEPS);
  return {
    gap: GAP_IN_STEPS * step,
    radius: Math.min(SIBHA_BEAD_RADIUS, (SIBHA_BEAD_RADIUS * step) / classicStep),
    step,
  };
}
