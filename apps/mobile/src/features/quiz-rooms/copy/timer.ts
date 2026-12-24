/** The last seconds of a question, when the ring turns to the danger colour and the screen reader hears the time (plan §4). */
export const DANGER_SECONDS = 3;

/** Whole seconds left until the close, rounded up, never negative: 10 means «ten» for the whole first second. */
export function secondsLeft(closesAtMs: number, nowMs: number): number {
  return Math.max(0, Math.ceil((closesAtMs - nowMs) / 1000));
}

/** The share of the question still to run, from 0 to 1, from the server's start and close times. */
export function fractionLeft(startsAtMs: number, closesAtMs: number, nowMs: number): number {
  const span = closesAtMs - startsAtMs;
  if (span <= 0) {
    return 0;
  }
  return Math.min(1, Math.max(0, (closesAtMs - nowMs) / span));
}

/** A full circle as an SVG path string, for Skia to trim: from the top, clockwise. */
export function circlePathData(centre: number, radius: number): string {
  const top = centre - radius;
  const bottom = centre + radius;
  return `M ${centre} ${top} A ${radius} ${radius} 0 1 1 ${centre} ${bottom} A ${radius} ${radius} 0 1 1 ${centre} ${top}`;
}

/** The window layouts a question is drawn in: a phone or a narrow tablet, an expanded window, a landscape phone. */
export type QuestionLayout = 'phone' | 'expanded' | 'landscape';

/** A question longer than this, or a font scale from this on, takes the smaller ring so the options keep their room. */
export const LONG_QUESTION_CHARS = 90;
export const LARGE_FONT_SCALE = 1.3;

/**
 * The ring's diameter (frame QuizRoomQuestion, Expanded, Landscape): 104 on a phone, 132 expanded, 84 in landscape, and 72
 * whenever the question is long or the text is large, so the options keep their room.
 */
export function timerSize(layout: QuestionLayout, questionText: string, fontScale: number): number {
  if (layout === 'landscape') {
    return 84;
  }
  if (questionText.length > LONG_QUESTION_CHARS || fontScale >= LARGE_FONT_SCALE) {
    return 72;
  }
  return layout === 'expanded' ? 132 : 104;
}
