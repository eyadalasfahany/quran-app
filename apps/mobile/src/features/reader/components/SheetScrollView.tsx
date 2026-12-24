import { useEffect } from 'react';
import { Platform, ScrollView, type ScrollViewProps } from 'react-native';
import { GestureDetector, useNativeGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedScrollHandler } from 'react-native-reanimated';

import { HIDDEN_SCROLL_INDICATORS } from '@/core/layout/hide-scroll-indicators';
import { KeyboardAvoider } from '@/shared/ui/KeyboardAvoider';

import { recordScroll, recordScrollTouch } from './sheet-motion';
import { useSheet, type SheetContextValue } from './sheet-context';

// A field inside the sheet scrolls above the keyboard on iOS; on Android the SheetHost makes the room.
const KEYBOARD_PROPS = {
  automaticallyAdjustKeyboardInsets: true,
  keyboardDismissMode: 'interactive',
  keyboardShouldPersistTaps: 'handled',
} as const;

/**
 * A scroll view for sheet content. Inside a SheetHost it scrolls only at the full detent, and its
 * native gesture runs alongside the sheet's pan, so a drag at the top hands over to the sheet.
 * Outside a sheet it is a plain ScrollView.
 */
export function SheetScrollView(props: ScrollViewProps) {
  const sheet = useSheet();
  if (sheet === null) {
    const scroll = <ScrollView {...KEYBOARD_PROPS} {...props} {...HIDDEN_SCROLL_INDICATORS} />;
    return Platform.OS === 'android' ? <KeyboardAvoider style={{ flex: 1 }}>{scroll}</KeyboardAvoider> : scroll;
  }
  return <SheetHostedScrollView {...props} sheet={sheet} />;
}

function SheetHostedScrollView({ sheet, ...props }: ScrollViewProps & { sheet: SheetContextValue }) {
  const scrollOffset = sheet.scrollOffset;
  const scrollTouched = sheet.scrollTouched;
  // A new scroll view starts at its top; the offset the last one left would keep a downward drag from moving the sheet.
  useEffect(() => {
    recordScroll(scrollOffset, 0);
  }, [scrollOffset]);
  const nativeGesture = useNativeGesture({
    onBegin: () => {
      'worklet';
      recordScrollTouch(scrollTouched, true);
    },
    onFinalize: () => {
      'worklet';
      recordScrollTouch(scrollTouched, false);
    },
    simultaneousWith: sheet.panGesture,
  });
  const onScroll = useAnimatedScrollHandler({
    onScroll: (event) => {
      'worklet';
      recordScroll(scrollOffset, event.contentOffset.y);
    },
  });

  return (
    <GestureDetector gesture={nativeGesture}>
      <Animated.ScrollView
        {...KEYBOARD_PROPS}
        {...props}
        // No overscroll: at the top, a downward drag moves the sheet rather than stretching the content.
        {...HIDDEN_SCROLL_INDICATORS}
        bounces={false}
        overScrollMode="never"
        onScroll={onScroll}
        scrollEnabled={sheet.detent === 'full'}
        scrollEventThrottle={16}
      />
    </GestureDetector>
  );
}
