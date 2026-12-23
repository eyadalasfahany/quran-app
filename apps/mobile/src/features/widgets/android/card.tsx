'use no memo';
// Widget trees are built by calling these functions directly, not rendered as React components, so the React Compiler
// must not memoise them: its useMemoCache hook throws "Invalid hook call" outside a render (the wide widget never drew).

import { FlexWidget, OverlapWidget, SvgWidget, type ClickActionProps } from 'react-native-android-widget';
import type { ReactNode } from 'react';


import { cardMotifSvg } from './card-motif';
import type { WidgetContext } from './context';
import type { HexColor } from './theme';
import { withAlpha } from './theme';

/** Widget padding and corner radius (ADR 0116 v2 frames: 14 dp, 24 dp). */
const CARD_PADDING = 14;
const CARD_RADIUS = 24;
const MOTIF_SIZE = 200;

/**
 * Home-screen widget card: solid brandSurface + soft hizb-star watermark (ADR 0035, amended 3 Nov 2026). The root is the
 * tap target and TalkBack label (ADR 0035 §1).
 */
export function card(
  ctx: WidgetContext,
  children: ReactNode[],
  options: {
    background?: HexColor;
    /** Top-to-bottom gradient instead of the solid background (v2 gold cards and sky). */
    gradient?: { from: HexColor; to: HexColor };
    /** Hairline colour of the card edge; defaults to the background (the gradient's top colour when one is set). */
    stroke?: HexColor;
    /** The soft star watermark. Brand cards keep it; the gold and plain cards of v2 do not draw it. */
    motif?: boolean;
    click?: ClickActionProps;
    accessibilityLabel: string;
  },
) {
  const { palette } = ctx;
  const background = options.background ?? palette.brandSurface;
  const edge = options.stroke ?? options.gradient?.from ?? background;
  const body = (
    <FlexWidget
      style={{
        flexDirection: 'column',
        height: 'match_parent',
        padding: CARD_PADDING,
        width: 'match_parent',
      }}
    >
      {children}
    </FlexWidget>
  );

  return (
    <OverlapWidget
      accessibilityLabel={options.accessibilityLabel}
      clickAction={options.click?.clickAction}
      clickActionData={options.click?.clickActionData}
      style={{
        ...(options.gradient
          ? { backgroundGradient: { ...options.gradient, orientation: 'TOP_BOTTOM' as const } }
          : { backgroundColor: background }),
        borderColor: edge,
        borderRadius: CARD_RADIUS,
        borderWidth: 1,
        height: 'match_parent',
        overflow: 'hidden',
        width: 'match_parent',
      }}
    >
      {options.motif === false ? null : (
        <FlexWidget
          style={{
            alignItems: 'flex-end',
            height: 'match_parent',
            justifyContent: 'flex-end',
            width: 'match_parent',
          }}
        >
          <SvgWidget
            style={{ height: MOTIF_SIZE, width: MOTIF_SIZE }}
            svg={cardMotifSvg(withAlpha(palette.onBrandSurface, 0.1), MOTIF_SIZE)}
          />
        </FlexWidget>
      )}
      {body}
    </OverlapWidget>
  );
}
