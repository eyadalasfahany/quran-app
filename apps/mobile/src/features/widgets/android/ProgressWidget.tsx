'use no memo';
// Widget trees are built by calling these functions directly, not rendered as React components, so the React Compiler
// must not memoise them: its useMemoCache hook throws "Invalid hook call" outside a render (the wide widget never drew).

import { FlexWidget, ListWidget } from 'react-native-android-widget';

import { formatPercent } from '@/core/i18n/numbers';

import { card } from './card';
import { openPath, type WidgetContext } from './context';
import { WIDGET_FONTS } from './fonts';
import { block, label, grow, column, row, ringWithCentre } from './primitives';
import { ringSvg } from './ring';
import { widgetPaths } from '../snapshot/deep-links';
import type { WidgetProgressRow } from '../snapshot/types';

/** Goal list height under the title: three 26 dp rows (WidgetsV2, medium progress). */
const GOAL_LIST_HEIGHT = 84;
/** The frame's ring: 96 dp with a 9 dp stroke, the track in tileGold and the fill in brand. */
const RING_SIZE = 96;
const RING_STROKE = 9;
/** A goal's check: 16 dp, filled brand when done. */
const CHECK_SIZE = 16;
/** Up to three goals, as the frame shows. */
const MAX_ROWS = 3;

function progressRow(ctx: WidgetContext, item: WidgetProgressRow) {
  const { palette, rtl } = ctx;
  const check = (
    <FlexWidget
      key="check"
      style={{
        alignItems: 'center',
        backgroundColor: item.done ? palette.brand : palette.surfaceRaised,
        borderColor: palette.tileGoldInk,
        borderRadius: CHECK_SIZE / 2,
        borderWidth: item.done ? 0 : 1.5,
        height: CHECK_SIZE,
        justifyContent: 'center',
        width: CHECK_SIZE,
      }}
    >
      {item.done ? label('✓', { align: 'center', color: palette.surfaceRaised, font: WIDGET_FONTS.bold, size: 10 }, rtl) : null}
    </FlexWidget>
  );
  return row(
    [
      check,
      grow(label(item.label, { color: palette.ink, font: WIDGET_FONTS.medium, size: 13 }, rtl), { paddingHorizontal: 8 }),
      label(item.value, { color: palette.inkMuted, font: WIDGET_FONTS.regular, inline: true, size: 12 }, rtl),
    ],
    rtl,
  );
}

/**
 * The 4×2 progress card (WidgetsV2, medium): a plain card with the 96 dp ring and its percent, the Amiri title, and up
 * to three goal rows. The title is the only text beside the ring: the summary band repeated it.
 */
export function ProgressWidget(ctx: WidgetContext) {
  const { labels, palette, rtl, snapshot } = ctx;
  const { progress } = snapshot;
  const percentText = formatPercent(progress.percent, ctx.locale);
  const ring = ringWithCentre(
    ringSvg({ fill: palette.brand, percent: progress.percent, size: RING_SIZE, stroke: RING_STROKE, track: palette.tileGold }),
    RING_SIZE,
    label(percentText, { align: 'center', color: palette.ink, font: WIDGET_FONTS.bold, size: 20 }, rtl),
  );

  const goalRows = progress.rows.slice(0, MAX_ROWS).map((item) => progressRow(ctx, item));
  const body =
    goalRows.length === 0 ? (
      label(labels.progressEmpty, { color: palette.inkMuted, font: WIDGET_FONTS.regular, maxLines: 2, size: 13 }, rtl)
    ) : (
      <ListWidget style={{ height: GOAL_LIST_HEIGHT, width: 'match_parent' }}>{goalRows}</ListWidget>
    );

  return card(
    ctx,
    [
      row(
        [
          ring,
          grow(
            column(
              [
                label(labels.progressTitle, { color: palette.ink, font: WIDGET_FONTS.display, size: 18 }, rtl),
                block({ height: 6 }),
                body,
              ],
              { justifyContent: 'center', width: 'match_parent' },
            ),
            { paddingHorizontal: 12 },
          ),
        ],
        rtl,
        { alignItems: 'center', height: 'match_parent' },
      ),
    ],
    {
      accessibilityLabel: `${labels.progressTitle}: ${percentText}`,
      background: palette.surfaceRaised,
      click: openPath(ctx, widgetPaths.progress),
      motif: false,
      stroke: palette.cardStroke,
    },
  );
}
