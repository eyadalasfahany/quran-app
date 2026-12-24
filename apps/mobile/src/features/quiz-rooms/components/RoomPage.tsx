import type { ComponentRef, ReactElement, ReactNode, RefObject } from 'react';
import { ScrollView, View, type RefreshControlProps, type ViewStyle } from 'react-native';

import { ContentColumn, HIDDEN_SCROLL_INDICATORS, useIsShortWindow, useWindowClass, WIDE_COLUMN_MAX_WIDTH } from '@/core/layout';
import { useScreenInsets } from '@/core/layout/useScreenInsets';
import { KeyboardAvoider } from '@/shared/ui/KeyboardAvoider';
import { SceneBand } from '@/shared/ui/SceneBand';
import { Screen } from '@/shared/ui/Screen';

const GUTTER = 20;

/**
 * The frame every quiz room screen sits in. With `scene` (the lobby, the countdown, the results) the arch scene runs
 * full-bleed at the top and scrolls with the content. With `header` (create, join, the question) the short hills band is
 * behind a top bar that stays in view. `footer` is the screen's action: pinned to the bottom on a phone, and after the
 * content on a wide or short window, as the frames draw it. Fields in it stay clear of the keyboard.
 */
export function RoomPage({
  scene,
  header,
  footer,
  footerInline = false,
  children,
  overlay,
  refreshControl,
  viewportRef,
  onMeasure,
  renderList,
  testID = 'room-page',
}: {
  scene?: ReactNode;
  header?: ReactNode;
  footer?: ReactNode;
  /** Puts the action after the content on every window (the results, whose ranking should not be cut by it). */
  footerInline?: boolean;
  children?: ReactNode;
  /** Drawn over the page (the reconnecting pill), and the sheets and dialogs. */
  overlay?: ReactNode;
  refreshControl?: ReactElement<RefreshControlProps>;
  /** The scroll view, for a screen that measures what is in view (the question's countdown). */
  viewportRef?: RefObject<ComponentRef<typeof ScrollView> | null>;
  /** Runs when the scroll view is laid out, its content changes size, or it scrolls. */
  onMeasure?: () => void;
  /** A virtualised list in place of the scroll view and `children` («إجابات الجميع»), given its content's style. */
  renderList?: (contentStyle: ViewStyle) => ReactNode;
  testID?: string;
}) {
  const insets = useScreenInsets();
  const short = useIsShortWindow();
  const wide = useWindowClass() === 'expanded' || short;
  const bottom = insets.bottom + 16;
  // The scene and the hills run to the window's edges; only the content clears a notch at the side.
  const sides = { paddingEnd: insets.end, paddingStart: insets.start };
  const inline = footerInline || wide;
  const pinned = footer !== undefined && footer !== null && !inline;

  return (
    <Screen railInset={false} sideInsets={false} testID={testID} topInset={false}>
      {header === undefined ? null : <SceneBand testID={`${testID}-band`} />}
      <KeyboardAvoider style={{ flex: 1 }}>
        {header === undefined ? null : (
          <View style={{ paddingTop: Math.max(insets.top, 8), ...sides }}>
            <View style={{ alignSelf: 'center', maxWidth: WIDE_COLUMN_MAX_WIDTH, paddingHorizontal: GUTTER, width: '100%' }}>{header}</View>
          </View>
        )}
        {renderList === undefined ? null : (
          <View style={{ flex: 1, ...sides }}>
            {renderList({ alignSelf: 'center', gap: 12, maxWidth: WIDE_COLUMN_MAX_WIDTH, paddingBottom: bottom, paddingHorizontal: GUTTER, paddingTop: 20, width: '100%' })}
          </View>
        )}
        {renderList === undefined ? (
        <ScrollView
          {...HIDDEN_SCROLL_INDICATORS}
          contentContainerStyle={{ flexGrow: 1, paddingBottom: pinned ? 16 : bottom }}
          keyboardShouldPersistTaps="handled"
          onContentSizeChange={onMeasure}
          onLayout={onMeasure}
          onScroll={onMeasure}
          ref={viewportRef}
          refreshControl={refreshControl}
          scrollEventThrottle={50}
          style={{ flex: 1 }}
          testID={`${testID}-scroll`}
        >
          {scene}
          <View style={sides}>
          <ContentColumn gutter={GUTTER} maxWidth={WIDE_COLUMN_MAX_WIDTH} testID={`${testID}-column`}>
            <View style={{ gap: 12, paddingTop: header === undefined ? 0 : 20 }}>
              {children}
              {inline ? footer : null}
            </View>
          </ContentColumn>
          </View>
        </ScrollView>
        ) : null}
        {pinned ? (
          <View style={sides}>
          <View
            style={{ alignSelf: 'center', gap: 10, maxWidth: WIDE_COLUMN_MAX_WIDTH, paddingBottom: bottom, paddingHorizontal: GUTTER, paddingTop: 8, width: '100%' }}
            testID={`${testID}-footer`}
          >
            {footer}
          </View>
          </View>
        ) : null}
      </KeyboardAvoider>
      {overlay}
    </Screen>
  );
}
