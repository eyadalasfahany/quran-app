'use no memo';
// Widget trees are built by calling these functions directly, not rendered as React components, so the React Compiler
// must not memoise them: its useMemoCache hook throws "Invalid hook call" outside a render (the wide widget never drew).

import { Children, type ReactNode } from 'react';
import {
  FlexWidget,
  OverlapWidget,
  SvgWidget,
  TextWidget,
  type ClickActionProps,
  type FlexWidgetStyle,
} from 'react-native-android-widget';

import type { WidgetFontName } from './fonts';
import type { HexColor } from './theme';

/**
 * The layout helpers every widget uses. They return the library's own primitives, not React components, so the
 * library can turn them into a RemoteViews tree. The library has no direction style and its START and END gravity
 * depend on the device, so the helpers use absolute alignment and order Arabic rows by hand (`orderedChildren`).
 */

export type TextOptions = {
  size: number;
  font: WidgetFontName;
  color: HexColor;
  align?: 'left' | 'right' | 'center';
  maxLines?: number;
  /** Keep the text its own width, for a label that sits in a row beside others. By default a label fills its column's
   * width, so its alignment applies (a wrap-content text sat on the left edge even in Arabic). */
  inline?: boolean;
  /** Line box in sp. Amiri's font padding makes a single line about 2.8× its size on Android; the display names pass a
   * tight line height so the 2-row cards fit. */
  lineHeight?: number;
};

/** Text aligned to the reading start: right in Arabic, left in English. */
export function startAlign(rtl: boolean): 'left' | 'right' {
  return rtl ? 'right' : 'left';
}

/**
 * The children of a row, in the order they are drawn left to right. A horizontal LinearLayout draws its first child on
 * the left, so an RTL row lists its children reversed: the first item sits on the right, as in the frames.
 */
export function orderedChildren(children: ReactNode[], rtl: boolean): ReactNode[] {
  const list = Children.toArray(children);
  return rtl ? list.reverse() : list;
}

export function label(text: string, options: TextOptions, rtl: boolean) {
  return (
    <TextWidget
      maxLines={options.maxLines ?? 1}
      style={{
        color: options.color,
        fontFamily: options.font,
        fontSize: options.size,
        textAlign: options.align ?? startAlign(rtl),
        ...(options.lineHeight === undefined ? {} : { lineHeight: options.lineHeight }),
        ...(options.inline ? {} : { width: 'match_parent' as const }),
      }}
      // Without an ellipsis a TextView past maxLines wraps and hides the rest: «أذكار الصباح» showed as «أذكار».
      text={text}
      truncate="END"
    />
  );
}

/**
 * A horizontal row, full width by default. A FlexWidget wraps its content otherwise, and a wrap-content row gives its
 * `flex` children no width: the progress card's text column vanished and its ring sat on the left even in Arabic.
 */
export function row(children: ReactNode[], rtl: boolean, style: FlexWidgetStyle = {}, click: ClickActionProps = {}) {
  return (
    <FlexWidget {...click} style={{ alignItems: 'center', flexDirection: 'row', width: 'match_parent', ...style }}>
      {orderedChildren(children, rtl)}
    </FlexWidget>
  );
}

export function column(children: ReactNode[], style: FlexWidgetStyle = {}, click: ClickActionProps = {}) {
  return (
    <FlexWidget {...click} style={{ flexDirection: 'column', ...style }}>
      {Children.toArray(children)}
    </FlexWidget>
  );
}

/** A flexible gap: takes the space left over, so the items after it sit at the far side. */
export function spacer() {
  return <FlexWidget style={{ flex: 1 }} />;
}

/** A fixed-size block, for dividers and bars. */
export function block(style: FlexWidgetStyle) {
  return <FlexWidget style={style} />;
}

/**
 * A ring with an element centred over it: the SVG ring and the centre content share one box. The centre content is
 * centred by its own container (CENTER gravity, which does not depend on the device direction).
 */
export function ringWithCentre(ringSvg: string, size: number, centre: ReactNode) {
  return (
    <OverlapWidget style={{ height: size, width: size }}>
      <SvgWidget style={{ height: size, width: size }} svg={ringSvg} />
      <FlexWidget
        style={{ alignItems: 'center', height: 'match_parent', justifyContent: 'center', width: 'match_parent' }}
      >
        {centre}
      </FlexWidget>
    </OverlapWidget>
  );
}

/**
 * Children drawn on top of one another, each filling the box: the first is the bottom layer. Used where an element sits
 * over the layout (the misbaha «+» over the ring's card, as the frame draws it) without taking a row of its own.
 */
export function layered(layers: ReactNode[]) {
  return (
    <OverlapWidget style={{ height: 'match_parent', width: 'match_parent' }}>{Children.toArray(layers)}</OverlapWidget>
  );
}

/** A child that takes the space it can, so the children after it sit at the far side of a row or column. */
export function grow(child: ReactNode, style: FlexWidgetStyle = {}) {
  return <FlexWidget style={{ flex: 1, flexDirection: 'column', ...style }}>{child}</FlexWidget>;
}
