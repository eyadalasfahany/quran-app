/**
 * A `#rrggbb` theme colour at an alpha, as `rgba(...)`, for a gradient stop or a translucent layer. Theme colours are
 * hex by definition (packages/design-tokens), so the channels are read straight from the string.
 */
export function withAlpha(hex: string, alpha: number): string {
  if (!/^#[0-9a-fA-F]{6}$/.test(hex)) {
    throw new Error(`withAlpha needs #rrggbb, got ${hex}`);
  }
  const channel = (start: number) => parseInt(hex.slice(start, start + 2), 16);
  return `rgba(${channel(1)}, ${channel(3)}, ${channel(5)}, ${alpha})`;
}
