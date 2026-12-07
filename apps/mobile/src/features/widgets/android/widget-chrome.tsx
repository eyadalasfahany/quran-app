'use no memo';

import { FlexWidget } from 'react-native-android-widget';
import type { ReactNode } from 'react';

import { radius } from '@quran/design-tokens';

import { column, label, row, spacer } from './primitives';
import { WIDGET_FONTS } from './fonts';
import type { WidgetContext } from './context';
import type { HexColor } from './theme';
import { withAlpha } from './theme';

/** Frosted wash on brandSurface (chips, meta bands, tiles). Clearer than 0.14 so cards read on green. */
export const ON_BRAND_WASH_ALPHA = 0.2;
/** Lighter wash for secondary tiles (wide prayer non-next, Azkar complete). */
export const ON_BRAND_WASH_ALPHA_LIGHT = 0.1;
/** Hairline on frosted cards for edge definition. */
const ON_BRAND_CARD_BORDER_ALPHA = 0.12;

/** Full-height column with space-between — no flex spacers that leave a void. */
export function widgetFaceColumn(children: ReactNode[], style: Record<string, unknown> = {}) {
  return column(children, { height: 'match_parent', justifyContent: 'space-between', width: 'match_parent', ...style });
}

/** A full-width column whose children sit on the reading start (right in Arabic). A column without a width wraps its
 * content and RemoteViews put it on the left edge, or dropped it entirely in a space-between face. */
export function startColumn(ctx: WidgetContext, children: ReactNode[]) {
  return column(children, { alignItems: ctx.rtl ? 'flex-end' : 'flex-start', width: 'match_parent' });
}

/** Amiri display name (prayer, surah) on brandSurface, with a tight line box so it fits a 2-row card. */
export function displayName(ctx: WidgetContext, text: string, size: number, inline = false) {
  return label(text, {
    color: ctx.palette.onBrandSurface,
    font: WIDGET_FONTS.display,
    inline,
    lineHeight: Math.round(size * 1.25),
    size,
  }, ctx.rtl);
}

/** One-row foot band: caption at the start, bold value at the end (the remaining time). */
export function onBrandSoftRow(ctx: WidgetContext, caption: string, value: string) {
  const { palette, rtl } = ctx;
  return row(
    [
      label(caption, { color: palette.onBrandSurfaceMuted, font: WIDGET_FONTS.medium, inline: true, size: 12 }, rtl),
      spacer(),
      label(value, { color: palette.onBrandSurface, font: WIDGET_FONTS.bold, inline: true, size: 17 }, rtl),
    ],
    rtl,
    {
      backgroundColor: withAlpha(palette.onBrandSurface, ON_BRAND_WASH_ALPHA),
      borderColor: withAlpha(palette.onBrandSurface, ON_BRAND_CARD_BORDER_ALPHA),
      borderRadius: radius.tile,
      borderWidth: 1,
      paddingHorizontal: 12,
      paddingVertical: 4,
    },
  );
}

/** Pill chip on fillSecondary (legacy neutral; prefer onBrandChip on green faces). */
export function fillChip(
  ctx: WidgetContext,
  text: string,
  options: { ink?: HexColor; size?: number; face?: 'brand' | 'neutral' } = {},
) {
  if (options.face !== 'neutral') {
    return onBrandChip(ctx, text, { muted: false, size: options.size });
  }
  const { palette, rtl } = ctx;
  return column(
    [
      <FlexWidget
        key="chip"
        style={{
          backgroundColor: palette.fillSecondary,
          borderRadius: radius.pill,
          paddingHorizontal: 10,
          paddingVertical: 4,
        }}
      >
        {label(text, {
          color: options.ink ?? palette.ink,
          font: WIDGET_FONTS.semiBold,
          inline: true,
          size: options.size ?? 15,
        }, rtl)}
      </FlexWidget>,
    ],
    { alignItems: rtl ? 'flex-end' : 'flex-start', width: 'match_parent' },
  );
}

/** The pill itself, its own width: for a row that puts something beside it. */
export function onBrandPill(ctx: WidgetContext, text: string, options: { muted?: boolean; size?: number } = {}) {
  const { palette, rtl } = ctx;
  return (
    <FlexWidget
      key="chip"
      style={{
        backgroundColor: withAlpha(palette.onBrandSurface, ON_BRAND_WASH_ALPHA),
        borderColor: withAlpha(palette.onBrandSurface, ON_BRAND_CARD_BORDER_ALPHA),
        borderRadius: radius.pill,
        borderWidth: 1,
        paddingHorizontal: 10,
        paddingVertical: 4,
      }}
    >
      {label(text, {
        color: options.muted ? palette.onBrandSurfaceMuted : palette.onBrandSurface,
        font: WIDGET_FONTS.semiBold,
        inline: true,
        size: options.size ?? 15,
      }, rtl)}
    </FlexWidget>
  );
}

/** Pill chip on brandSurface (time, place, counts), on the reading start of a full-width line. */
export function onBrandChip(
  ctx: WidgetContext,
  text: string,
  options: { muted?: boolean; size?: number } = {},
) {
  return startColumn(ctx, [onBrandPill(ctx, text, options)]);
}

/** Foot band on brandSurface: frosted wash + cream type (Misbaha target, progress summary, remaining). */
export function onBrandSoftBand(
  ctx: WidgetContext,
  caption: string,
  value: string,
  options: { valueSize?: number } = {},
) {
  const { palette, rtl } = ctx;
  return (
    <FlexWidget
      style={{
        backgroundColor: withAlpha(palette.onBrandSurface, ON_BRAND_WASH_ALPHA),
        borderColor: withAlpha(palette.onBrandSurface, ON_BRAND_CARD_BORDER_ALPHA),
        borderRadius: radius.tile,
        borderWidth: 1,
        flexDirection: 'column',
        flexGap: 4,
        paddingHorizontal: 14,
        paddingVertical: 12,
        width: 'match_parent',
      }}
    >
      {label(caption, { color: palette.onBrandSurfaceMuted, font: WIDGET_FONTS.medium, size: 12 }, rtl)}
      {label(value, { color: palette.onBrandSurface, font: WIDGET_FONTS.bold, size: options.valueSize ?? 20 }, rtl)}
    </FlexWidget>
  );
}

/** @deprecated Use onBrandSoftBand on green widget faces. */
export function brandSurfaceBand(
  ctx: WidgetContext,
  caption: string,
  value: string,
  options: { valueSize?: number } = {},
) {
  return onBrandSoftBand(ctx, caption, value, options);
}

/** Band on fillSecondary for neutral footers (not used on brand faces). */
export function fillSecondaryBand(ctx: WidgetContext, caption: string, value: string) {
  const { palette, rtl } = ctx;
  return (
    <FlexWidget
      style={{
        backgroundColor: palette.fillSecondary,
        borderRadius: radius.tile,
        flexDirection: 'column',
        paddingHorizontal: 12,
        paddingVertical: 8,
        width: 'match_parent',
      }}
    >
      {label(caption, { color: palette.inkMuted, font: WIDGET_FONTS.regular, size: 11 }, rtl)}
      {label(value, { color: palette.ink, font: WIDGET_FONTS.bold, size: 15 }, rtl)}
    </FlexWidget>
  );
}
