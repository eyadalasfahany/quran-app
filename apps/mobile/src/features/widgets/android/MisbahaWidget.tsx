'use no memo';
// Widget trees are built by calling these functions directly, not rendered as React components, so the React Compiler
// must not memoise them: its useMemoCache hook throws "Invalid hook call" outside a render (the wide widget never drew).

import { FlexWidget, SvgWidget } from 'react-native-android-widget';

import { formatNumber } from '@/core/i18n/numbers';

import { card } from './card';
import { openPath, type WidgetContext } from './context';
import { WIDGET_FONTS } from './fonts';
import { column, label, layered, ringWithCentre } from './primitives';
import { plusIconSvg } from './plus-icon';
import { ringSvg, clampPercent } from './ring';
import { MISBAHA_TAP_ACTION } from './names';
import { widgetPaths } from '../snapshot/deep-links';

/** The frame's ring (WidgetsV2, small misbaha): 104 dp, 8 dp stroke, the count and target inside it. */
const RING_SIZE = 104;
const RING_STROKE = 8;
/** The 40 dp brand «+» over the card's bottom end corner (left in Arabic, right in English), as the frame draws it. */
const PLUS_SIZE = 40;
/** Count size inside the ring (Amiri, the display face, as the frame). */
const COUNT_SIZE = 28;

/**
 * The 2×2 misbaha widget (AndroidWidgets frame): header, ring with the bold count and the target under it, and a cream
 * «+» over the bottom end corner. The old target band repeated the header and overflowed the card.
 */
export function MisbahaWidget(ctx: WidgetContext) {
  const { labels, locale, palette, rtl, snapshot } = ctx;
  const { misbaha } = snapshot;
  const count = formatNumber(misbaha.count, locale);
  const target = misbaha.target !== null && misbaha.target > 0 ? misbaha.target : null;
  const targetText = target === null ? labels.misbahaNoTarget : `${labels.of} ${formatNumber(target, locale)}`;
  const percent = target === null ? 0 : clampPercent((misbaha.count / target) * 100);
  const ringFill = ctx.mode === 'dark' ? palette.goldBright : palette.gold;

  const plus = (
    <FlexWidget
      accessibilityLabel={labels.countAction}
      clickAction={MISBAHA_TAP_ACTION}
      clickActionData={{}}
      key="plus"
      style={{
        alignItems: 'center',
        backgroundColor: palette.brand,
        borderRadius: PLUS_SIZE / 2,
        height: PLUS_SIZE,
        justifyContent: 'center',
        width: PLUS_SIZE,
      }}
    >
      <SvgWidget style={{ height: PLUS_SIZE - 4, width: PLUS_SIZE - 4 }} svg={plusIconSvg(palette.surfaceRaised, PLUS_SIZE - 4)} />
    </FlexWidget>
  );

  // Count uses UI bold (not Amiri display): Amiri's metrics sit the digit low/right in OverlapWidget.
  const centre = column(
    [
      label(count, { align: 'center', color: palette.ink, font: WIDGET_FONTS.display, inline: true, size: COUNT_SIZE }, rtl),
      label(targetText, { align: 'center', color: palette.inkMuted, font: WIDGET_FONTS.regular, inline: true, size: 11 }, rtl),
    ],
    { alignItems: 'center' },
  );

  const ring = ringWithCentre(
    ringSvg({ fill: ringFill, percent, size: RING_SIZE, stroke: RING_STROKE, track: palette.tileGold }),
    RING_SIZE,
    centre,
  );

  const face = column(
    [
      label(labels.misbaha, { color: palette.inkMuted, font: WIDGET_FONTS.medium, size: 12 }, rtl),
      column([ring], { alignItems: 'center', flex: 1, justifyContent: 'center', width: 'match_parent' }),
    ],
    { height: 'match_parent', width: 'match_parent' },
  );
  // The «+» layer: the disc at the bottom end corner, over the ring card (left in Arabic, right in English).
  const plusLayer = column([plus], {
    alignItems: rtl ? 'flex-start' : 'flex-end',
    height: 'match_parent',
    justifyContent: 'flex-end',
    width: 'match_parent',
  });

  return card(ctx, [layered([face, plusLayer])], {
    accessibilityLabel: `${labels.misbaha}: ${count} ${targetText}`,
    gradient: { from: palette.surfaceRaised, to: palette.cardGradientEnd },
    click: openPath(ctx, widgetPaths.misbaha),
    motif: false,
    stroke: palette.cardStroke,
  });
}
