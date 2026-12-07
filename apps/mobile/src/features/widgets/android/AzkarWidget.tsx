'use no memo';
// Widget trees are built by calling these functions directly, not rendered as React components, so the React Compiler
// must not memoise them: its useMemoCache hook throws "Invalid hook call" outside a render (the wide widget never drew).

import { formatNumber } from '@/core/i18n/numbers';

import { card } from './card';
import { openPath, type WidgetContext } from './context';
import { WIDGET_FONTS } from './fonts';
import { block, column, grow, label, ringWithCentre, row } from './primitives';
import { clampPercent, ringSvg } from './ring';
import { ON_BRAND_WASH_ALPHA, ON_BRAND_WASH_ALPHA_LIGHT, onBrandPill, startColumn, widgetFaceColumn } from './widget-chrome';
import { widgetPaths } from '../snapshot/deep-links';
import type { WidgetAzkarSession } from '../snapshot/types';
import { withAlpha } from './theme';

/** The frame's mini session ring (WidgetContinueReading Azkar row): 44 dp, 5 dp stroke. */
const RING_SIZE = 44;
const RING_STROKE = 5;
/** Ring, gap, two 11 sp title lines and the tile padding. */
const TILE_HEIGHT = 92;

function sessionPercent(session: WidgetAzkarSession): number {
  if (session.complete) {
    return 100;
  }
  return session.total > 0 ? clampPercent((session.done / session.total) * 100) : 0;
}

/** One session: ring tile with clearer done vs in-progress contrast on brandSurface. */
function sessionTile(ctx: WidgetContext, session: WidgetAzkarSession) {
  const { palette, rtl } = ctx;
  const percent = sessionPercent(session);
  const ringTrack = withAlpha(palette.onBrandSurface, 0.2);
  const centre = session.complete
    ? label('✓', { align: 'center', color: palette.gold, font: WIDGET_FONTS.bold, size: 14 }, rtl)
    : null;
  const ring = ringWithCentre(
    ringSvg({
      fill: palette.gold,
      percent,
      size: RING_SIZE,
      stroke: RING_STROKE,
      track: ringTrack,
    }),
    RING_SIZE,
    centre,
  );
  const wash = withAlpha(palette.onBrandSurface, session.complete ? ON_BRAND_WASH_ALPHA_LIGHT : ON_BRAND_WASH_ALPHA);
  return grow(
    // Two lines: a tile is ~64 dp wide and «أذكار الصباح» does not fit on one.
    column([ring, label(session.title, { align: 'center', color: session.complete ? palette.onBrandSurfaceMuted : palette.onBrandSurface, font: WIDGET_FONTS.medium, maxLines: 2, size: 11 }, rtl)], {
      alignItems: 'center',
      backgroundColor: wash,
      borderRadius: 12,
      flexGap: 4,
      // One height for every tile, room for a two-line title, so a long title does not make its tile taller.
      height: TILE_HEIGHT,
      paddingBottom: 6,
      paddingHorizontal: 2,
      paddingTop: 4,
      // Full width: a wrap-content tile measured the title on one unbounded line and clipped it to «أذكار».
      width: 'match_parent',
    }),
    { alignItems: 'center' },
  );
}

/**
 * The 4×2 Azkar status widget: header, completion chip and five denser session tiles.
 */
export function AzkarWidget(ctx: WidgetContext) {
  const { labels, palette, rtl, snapshot } = ctx;
  const click = openPath(ctx, widgetPaths.azkar);

  if (snapshot.azkar === null) {
    return card(ctx, [
      label(labels.azkarTitle, { color: palette.onBrandSurfaceMuted, font: WIDGET_FONTS.medium, size: 12 }, rtl),
      label(labels.azkarEmpty, { color: palette.onBrandSurface, font: WIDGET_FONTS.regular, maxLines: 2, size: 14 }, rtl),
    ], { accessibilityLabel: `${labels.azkarTitle}: ${labels.azkarEmpty}`, click });
  }

  const sessions = snapshot.azkar.sessions;
  const summary = sessions.filter((session) => session.complete).length;
  const summaryText = `${formatNumber(summary, ctx.locale)} ${labels.of} ${formatNumber(sessions.length, ctx.locale)}`;

  return card(ctx, [
    widgetFaceColumn([
      startColumn(ctx, [
        label(labels.azkarTitle, { color: palette.onBrandSurfaceMuted, font: WIDGET_FONTS.medium, size: 12 }, rtl),
        block({ height: 6 }),
        onBrandPill(ctx, summaryText, { size: 13 }),
      ]),
      row(
        sessions.map((session) => sessionTile(ctx, session)),
        rtl,
        { flexGap: 4 },
      ),
    ]),
  ], {
    accessibilityLabel: `${labels.azkarTitle}: ${summaryText}`,
    click,
  });
}
