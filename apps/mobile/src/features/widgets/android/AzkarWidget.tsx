'use no memo';
// Widget trees are built by calling these functions directly, not rendered as React components, so the React Compiler
// must not memoise them: its useMemoCache hook throws "Invalid hook call" outside a render (the wide widget never drew).

import { FlexWidget, SvgWidget } from 'react-native-android-widget';

import { formatPercent } from '@/core/i18n/numbers';

import { card } from './card';
import { openPath, type WidgetContext } from './context';
import { WIDGET_FONTS } from './fonts';
import { block, column, grow, label, layered, row } from './primitives';
import { clampPercent } from './ring';
import { SCENE_AFTER_SVG, SCENE_EVENING_SVG, SCENE_MORNING_SVG } from './widget-art';
import { widgetPaths } from '../snapshot/deep-links';
import type { WidgetAzkarSession } from '../snapshot/types';

/** Scene art by position: morning (light gold), evening (night), after prayer (green), as the frame. */
// Scene art by the session's category id; any other session uses the after-prayer scene.
const SCENES: Record<string, string> = { evening: SCENE_EVENING_SVG, morning: SCENE_MORNING_SVG };
const MAX_TILES = 3;
/** Each tile is about 70 dp wide in the 4×2 card; the tile is a fixed height so a long title never grows it. */
const TILE_HEIGHT = 84;
const TILE_RADIUS = 16;

function sessionPercent(session: WidgetAzkarSession): number {
  if (session.complete) {
    return 100;
  }
  return session.total > 0 ? clampPercent((session.done / session.total) * 100) : 0;
}

/**
 * One scene tile: the scene art behind its name at the start end, and a percent chip only where the session has
 * progress. The name is light on the two dark scenes and dark on the morning scene.
 */
function sessionTile(ctx: WidgetContext, session: WidgetAzkarSession) {
  const { palette, rtl, locale } = ctx;
  const isMorning = session.id === 'morning';
  const nameColor = isMorning ? palette.ink : palette.surfaceRaised;
  const art = (
    <SvgWidget key="scene" style={{ height: TILE_HEIGHT, width: 'match_parent' }} svg={SCENES[session.id] ?? SCENE_AFTER_SVG} />
  );
  const name = column(
    [label(session.title, { color: nameColor, font: WIDGET_FONTS.display, maxLines: 2, size: 15 }, rtl)],
    { height: 'match_parent', justifyContent: 'flex-end', paddingBottom: 8, paddingHorizontal: 10, width: 'match_parent' },
  );
  const hasProgress = session.total > 0 && session.done > 0 && !session.complete;
  const chip = hasProgress ? (
    <FlexWidget
      key="chip"
      style={{ backgroundColor: palette.surfaceRaised, borderRadius: 999, paddingHorizontal: 6, paddingVertical: 2, width: 'wrap_content' }}
    >
      {label(formatPercent(sessionPercent(session), locale), { color: palette.brand, font: WIDGET_FONTS.semiBold, inline: true, size: 10 }, rtl)}
    </FlexWidget>
  ) : null;
  const top = column([chip ?? block({ height: 1 })], { alignItems: rtl ? 'flex-end' : 'flex-start', paddingHorizontal: 8, paddingTop: 8, width: 'match_parent' });
  return grow(
    <FlexWidget key="tile" style={{ borderRadius: TILE_RADIUS, height: TILE_HEIGHT, width: 'match_parent' }}>
      {layered([art, column([top, name], { height: 'match_parent', width: 'match_parent' })])}
    </FlexWidget>,
  );
}

/**
 * The 4×2 Azkar card (WidgetsV2, medium): a plain card with the Amiri title and three scene tiles, each with its name.
 */
export function AzkarWidget(ctx: WidgetContext) {
  const { labels, palette, rtl, snapshot } = ctx;
  const click = openPath(ctx, widgetPaths.azkar);
  const plain = { background: palette.surfaceRaised, motif: false, stroke: palette.cardStroke };

  if (snapshot.azkar === null) {
    return card(ctx, [
      label(labels.azkarTitle, { color: palette.inkMuted, font: WIDGET_FONTS.medium, size: 12 }, rtl),
      label(labels.azkarEmpty, { color: palette.ink, font: WIDGET_FONTS.regular, maxLines: 2, size: 14 }, rtl),
    ], { ...plain, accessibilityLabel: `${labels.azkarTitle}: ${labels.azkarEmpty}`, click });
  }

  const sessions = snapshot.azkar.sessions.slice(0, MAX_TILES);

  return card(ctx, [
    column(
      [
        label(labels.azkarTitle, { color: palette.ink, font: WIDGET_FONTS.display, size: 17 }, rtl),
        block({ height: 8 }),
        row(
          sessions.map((session) => sessionTile(ctx, session)),
          rtl,
          { flexGap: 8, width: 'match_parent' },
        ),
      ],
      { width: 'match_parent' },
    ),
  ], {
    ...plain,
    accessibilityLabel: `${labels.azkarTitle}: ${sessions.filter((session) => session.complete).length} ${labels.of} ${sessions.length}`,
    click,
  });
}
