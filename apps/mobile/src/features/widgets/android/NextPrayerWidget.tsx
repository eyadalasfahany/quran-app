'use no memo';
// Widget trees are built by calling these functions directly, not rendered as React components, so the React Compiler
// must not memoise them: its useMemoCache hook throws "Invalid hook call" outside a render (the wide widget never drew).

import { FlexWidget, SvgWidget } from 'react-native-android-widget';

import { label, layered, row, spacer } from './primitives';
import { card } from './card';
import { openPath, type WidgetContext } from './context';
import { WIDGET_FONTS } from './fonts';
import { prayerName, prayerRemaining, prayerTime } from './prayer-text';
import { skyGradient } from './sky';
import { MOSQUE_SVG } from './widget-art';
import { widgetFaceColumn } from './widget-chrome';
import { prayerStateAt } from '../snapshot/select';
import { widgetPaths } from '../snapshot/deep-links';
import { withAlpha } from './theme';

/** The mosque art: 110 dp wide at 55% opacity, on the card's end side (frame: WidgetsV2, small next prayer). */
const MOSQUE_WIDTH = 110;
const MOSQUE_HEIGHT = Math.round((MOSQUE_WIDTH * 76.5) / 152);

/**
 * The 2×2 next-prayer widget (WidgetsV2, small): a day or night sky with the mosque art, the caption, the name, the
 * time, and a glass foot with the time left. A missing or stale time is never drawn (ADR 0035 §1.8).
 */
export function NextPrayerWidget(ctx: WidgetContext) {
  const { labels, palette, rtl } = ctx;
  const { prayer } = ctx.snapshot;
  const state = prayerStateAt(prayer, ctx.now.getTime());
  const click = openPath(ctx, widgetPaths.prayer);

  if (state.kind === 'next') {
    const name = prayerName(labels, state.key, state.at);
    const time = prayerTime(ctx, state.at);
    const remaining = prayerRemaining(ctx, state.at);
    const mosque = (
      <FlexWidget
        key="mosque"
        style={{ alignItems: 'flex-end', height: 'match_parent', justifyContent: 'flex-end', width: 'match_parent' }}
      >
        <SvgWidget
          style={{ height: MOSQUE_HEIGHT, width: MOSQUE_WIDTH }}
          svg={MOSQUE_SVG.replace('<svg ', '<svg opacity="0.55" ')}
        />
      </FlexWidget>
    );
    const foot = row(
      [
        label(labels.remaining, { color: palette.heroInk, font: WIDGET_FONTS.regular, inline: true, size: 11 }, rtl),
        spacer(),
        label(remaining, { color: palette.heroAccent, font: WIDGET_FONTS.bold, inline: true, size: 15 }, rtl),
      ],
      rtl,
      {
        backgroundColor: withAlpha(palette.heroInk, 0.12),
        borderColor: withAlpha(palette.heroInk, 0.3),
        borderRadius: 14,
        borderWidth: 1,
        paddingHorizontal: 10,
        paddingVertical: 6,
      },
    );
    const face = widgetFaceColumn([
      label(labels.nextPrayer, { color: palette.heroAccent, font: WIDGET_FONTS.medium, size: 11 }, rtl),
      label(name, { color: palette.heroInk, font: WIDGET_FONTS.display, lineHeight: 38, size: 30 }, rtl),
      label(time, { color: palette.heroInk, font: WIDGET_FONTS.regular, size: 12 }, rtl),
      spacer(),
      foot,
    ]);
    return card(ctx, [layered([mosque, face])], {
      accessibilityLabel: `${labels.nextPrayer}: ${name} ${time}, ${labels.remaining} ${remaining}`,
      gradient: skyGradient(ctx),
      click,
      motif: false,
    });
  }

  const message = state.kind === 'noLocation' ? labels.noLocation : labels.stale;
  return card(ctx, [
    label(labels.nextPrayer, { color: palette.onBrandSurfaceMuted, font: WIDGET_FONTS.medium, size: 12 }, rtl),
    label(message, { color: palette.onBrandSurface, font: WIDGET_FONTS.regular, maxLines: 3, size: 14 }, rtl),
  ], { accessibilityLabel: `${labels.nextPrayer}: ${message}`, click });
}
