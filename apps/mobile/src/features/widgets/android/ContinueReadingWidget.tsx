'use no memo';
// Widget trees are built by calling these functions directly, not rendered as React components, so the React Compiler
// must not memoise them: its useMemoCache hook throws "Invalid hook call" outside a render (the wide widget never drew).


import { formatNumber } from '@/core/i18n/numbers';

import { card } from './card';
import { openPath, type WidgetContext } from './context';
import { WIDGET_FONTS } from './fonts';
import { block, column, grow, label, layered, row } from './primitives';
import { startColumn, widgetFaceColumn } from './widget-chrome';
import { widgetPaths } from '../snapshot/deep-links';

/** The wird bar's split: the filled part and the rest, both 0 to 100 and never negative. */
function barWeights(percent: number): { filled: number; rest: number } {
  const clamped = Math.min(100, Math.max(0, Math.round(percent)));
  return { filled: Math.max(clamped, 0), rest: Math.max(100 - clamped, 0) };
}

/** The gap between the reading and the page (WidgetsV2 frame: 14 dp). */
const COLUMN_GAP = 14;
/** The page shape's size (WidgetsV2 frame: 84 × 112 dp). */
const PAGE_WIDTH = 84;
const PAGE_HEIGHT = 112;

/**
 * The 4×2 continue-reading card (WidgetsV2, medium): a gold card with the eyebrow, the surah in Amiri, the place, the
 * day's wird bar when the snapshot has it, and a page shape at the end side with no text on it.
 */
export function ContinueReadingWidget(ctx: WidgetContext) {
  const { labels, palette, rtl, snapshot } = ctx;
  const { reading, wird } = snapshot;

  if (reading === null) {
    return card(ctx, [
      label(labels.continueReading, { color: palette.gold, font: WIDGET_FONTS.medium, size: 12 }, rtl),
      label(labels.openApp, { color: palette.ink, font: WIDGET_FONTS.regular, maxLines: 2, size: 14 }, rtl),
    ], {
      accessibilityLabel: `${labels.continueReading}: ${labels.openApp}`,
      click: { clickAction: 'OPEN_APP' },
      gradient: { from: palette.surfaceRaised, to: palette.cardGradientEnd },
      motif: false,
      stroke: palette.cardStroke,
    });
  }

  const place = `${labels.ayahLabel} ${formatNumber(reading.ayah, ctx.locale)} · ${labels.pageLabel} ${formatNumber(reading.page, ctx.locale)}`;

  const readingColumn = grow(
    widgetFaceColumn([
      startColumn(ctx, [
        label(labels.continueReading, { color: palette.gold, font: WIDGET_FONTS.medium, size: 12 }, rtl),
        label(reading.surah, { color: palette.ink, font: WIDGET_FONTS.display, lineHeight: 33, size: 26 }, rtl),
        label(place, { color: palette.inkMuted, font: WIDGET_FONTS.regular, size: 12 }, rtl),
      ]),
      wird === null ? block({ height: 1 }) : wirdBlock(ctx, wird.done, wird.target),
    ]),
    { height: 'match_parent' },
  );

  // A page with no text: a tile-gold sheet under a surface-raised one, at the end side.
  const page = layered([
    block({ backgroundColor: palette.tileGold, borderRadius: 8, height: PAGE_HEIGHT, width: PAGE_WIDTH }),
    column(
      [block({ backgroundColor: palette.surfaceRaised, borderColor: palette.tileGold, borderRadius: 8, borderWidth: 1, height: PAGE_HEIGHT, width: PAGE_WIDTH })],
      { alignItems: 'center', height: 'match_parent', justifyContent: 'center', width: 'match_parent' },
    ),
  ]);

  return card(
    ctx,
    [row([readingColumn, page], rtl, { flex: 1, flexGap: COLUMN_GAP })],
    {
      accessibilityLabel: `${labels.continueReading}: ${reading.surah}, ${place}`,
      click: openPath(ctx, widgetPaths.reading(reading.verseKey)),
      gradient: { from: palette.surfaceRaised, to: palette.cardGradientEnd },
      motif: false,
      stroke: palette.cardStroke,
    },
  );
}

/** The day's wird: the count and a gold bar (goldBright to gold on the tile-gold track). */
function wirdBlock(ctx: WidgetContext, done: number, target: number) {
  const { labels, palette, locale, rtl } = ctx;
  const fraction = target > 0 ? (done / target) * 100 : 0;
  const { filled, rest } = barWeights(fraction);
  return column(
    [
      label(`${labels.wirdTitle} ${formatNumber(done, locale)} ${labels.of} ${formatNumber(target, locale)}`, {
        color: palette.inkMuted,
        font: WIDGET_FONTS.regular,
        size: 11,
      }, rtl),
      block({ height: 6 }),
      row(
        [
          filled > 0 ? block({ backgroundColor: palette.gold, borderRadius: 3, flex: filled, height: 6 }) : null,
          rest > 0 ? block({ backgroundColor: palette.tileGold, borderRadius: 3, flex: rest, height: 6 }) : null,
        ],
        rtl,
        { width: 'match_parent' },
      ),
    ],
    { justifyContent: 'center', width: 'match_parent' },
  );
}
