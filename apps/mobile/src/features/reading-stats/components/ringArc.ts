export type RingArc = {
  cx: number;
  cy: number;
  radius: number;
  /** 0 to 1; values outside are clamped. */
  fraction: number;
  /** Clockwise from twelve o'clock in LTR; counter-clockwise in RTL (the arc starts at the start edge's side). */
  clockwise: boolean;
};

const round = (value: number) => Number(value.toFixed(2));

/**
 * The path of a progress arc that starts at twelve o'clock. Built from arc commands rather than a transform, so
 * the direction does not depend on how a platform orders rotate and mirror. Returns null for an empty arc.
 */
export function ringArcPath({ cx, cy, radius, fraction, clockwise }: RingArc): string | null {
  const clamped = Math.min(1, Math.max(0, fraction));
  if (clamped <= 0) {
    return null;
  }
  const sweep = clockwise ? 1 : 0;
  const top = `M${round(cx)} ${round(cy - radius)}`;
  if (clamped >= 1) {
    const bottom = `A${round(radius)} ${round(radius)} 0 1 ${sweep} ${round(cx)} ${round(cy + radius)}`;
    const back = `A${round(radius)} ${round(radius)} 0 1 ${sweep} ${round(cx)} ${round(cy - radius)}`;
    return `${top} ${bottom} ${back}`;
  }
  const angle = 2 * Math.PI * clamped;
  const direction = clockwise ? 1 : -1;
  const x = cx + direction * radius * Math.sin(angle);
  const y = cy - radius * Math.cos(angle);
  const largeArc = angle > Math.PI ? 1 : 0;
  return `${top} A${round(radius)} ${round(radius)} 0 ${largeArc} ${sweep} ${round(x)} ${round(y)}`;
}
