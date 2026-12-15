import type { HexColor } from './theme';
import type { WidgetContext } from './context';

/** The next-prayer sky (ADR 0116 v2). Night from Maghrib to Fajr, the same rule as Home's hero. */
export function isNightAt(ctx: WidgetContext): boolean {
  const today = ctx.now.toDateString();
  const entries = ctx.snapshot.prayer.entries.filter((entry) => new Date(entry.at).toDateString() === today);
  const fajr = entries.find((entry) => entry.key === 'fajr')?.at;
  const maghrib = entries.find((entry) => entry.key === 'maghrib')?.at;
  if (fajr === undefined || maghrib === undefined) {
    return false;
  }
  const now = ctx.now.getTime();
  return now >= maghrib || now < fajr;
}

export function skyGradient(ctx: WidgetContext): { from: HexColor; to: HexColor } {
  const { palette } = ctx;
  return isNightAt(ctx)
    ? { from: palette.heroNightTop, to: palette.heroNightBottom }
    : { from: palette.heroDayTop, to: palette.heroDayBottom };
}
