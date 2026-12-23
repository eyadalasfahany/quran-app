'use no memo';

import { FlexWidget } from 'react-native-android-widget';
import type { ReactNode } from 'react';

import { label, row, spacer } from './primitives';
import { WIDGET_FONTS } from './fonts';
import { withAlpha, type WidgetPalette } from './theme';
import { displayName, onBrandPill, onBrandSoftRow, startColumn, widgetFaceColumn } from './widget-chrome';
import type { WidgetContext } from './context';
import type { PrayerEntry, PrayerKey } from '../snapshot/types';

/** Today's five prayers in display order (fajr → isha). */
export const PRAYER_DOT_ORDER: readonly PrayerKey[] = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];

const DOT_SIZE = 8;

export type PrayerDotState = 'past' | 'next' | 'future';

export function prayerDotState(
  key: PrayerKey,
  nextKey: PrayerKey,
  entryAt: number | undefined,
  nowMs: number,
): PrayerDotState {
  if (key === nextKey) {
    return 'next';
  }
  if (entryAt !== undefined && entryAt < nowMs) {
    return 'past';
  }
  return 'future';
}

function todaysEntries(entries: readonly PrayerEntry[], now: Date): PrayerEntry[] {
  const today = now.toDateString();
  return entries.filter((entry) => new Date(entry.at).toDateString() === today);
}

function prayerDot(palette: WidgetPalette, state: PrayerDotState, key: PrayerKey) {
  const round = DOT_SIZE / 2;
  if (state === 'next') {
    return (
      <FlexWidget
        key={key}
        style={{ backgroundColor: palette.onBrandSurface, borderRadius: round, height: DOT_SIZE, width: DOT_SIZE }}
      />
    );
  }
  if (state === 'past') {
    return (
      <FlexWidget
        key={key}
        style={{
          backgroundColor: withAlpha(palette.onBrandSurface, 0.35),
          borderRadius: round,
          height: DOT_SIZE,
          width: DOT_SIZE,
        }}
      />
    );
  }
  return (
    <FlexWidget
      key={key}
      style={{
        backgroundColor: withAlpha(palette.onBrandSurface, 0),
        borderColor: palette.onBrandSurfaceMuted,
        borderRadius: round,
        borderWidth: 1,
        height: DOT_SIZE,
        width: DOT_SIZE,
      }}
    />
  );
}

/** Five prayer dots for today's cycle; the next prayer is a filled onBrand circle. */
export function prayerDots(ctx: WidgetContext, nextKey: PrayerKey): ReactNode {
  const { palette, rtl, now } = ctx;
  const nowMs = now.getTime();
  const byKey = new Map(todaysEntries(ctx.snapshot.prayer.entries, now).map((entry) => [entry.key, entry.at]));
  const dots = PRAYER_DOT_ORDER.map((key) =>
    prayerDot(palette, prayerDotState(key, nextKey, byKey.get(key), nowMs), key),
  );
  return row(dots, rtl, { flexGap: 5, width: 'wrap_content' });
}

/** Header and display name. */
export function prayerSmallTop(ctx: WidgetContext, header: string, name: string): ReactNode {
  const { palette, rtl } = ctx;
  return startColumn(ctx, [
    label(header, { color: palette.onBrandSurfaceMuted, font: WIDGET_FONTS.medium, size: 12 }, rtl),
    displayName(ctx, name, 28),
  ]);
}

/**
 * Card body (WidgetNextPrayerSmall): header and name, then the time chip with the five dots on one line, then a one-row
 * remaining band. Three stacked blocks overflowed the 2-row card and the dots and band were cut off.
 */
export function prayerSmallBody(
  ctx: WidgetContext,
  options: { header: string; name: string; nextKey: PrayerKey; time: string; remaining: string },
): ReactNode {
  const { labels, rtl } = ctx;
  return widgetFaceColumn([
    prayerSmallTop(ctx, options.header, options.name),
    row([onBrandPill(ctx, options.time, { size: 13 }), spacer(), prayerDots(ctx, options.nextKey)], rtl),
    onBrandSoftRow(ctx, labels.remaining, options.remaining),
  ]);
}
