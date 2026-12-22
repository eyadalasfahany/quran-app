import { Platform, ScrollView, type ScrollViewProps } from 'react-native';

import { HIDDEN_SCROLL_INDICATORS } from '@/core/layout/hide-scroll-indicators';

import { KeyboardAvoider } from './KeyboardAvoider';

/** ScrollView that lifts its content above the keyboard: iOS insets it, and on Android it sits in a `KeyboardAvoider`. */
export function KeyboardAwareScrollView(props: ScrollViewProps) {
  const scroll = (
    <ScrollView
      {...HIDDEN_SCROLL_INDICATORS}
      automaticallyAdjustKeyboardInsets
      keyboardDismissMode="interactive"
      keyboardShouldPersistTaps="handled"
      {...props}
    />
  );
  return Platform.OS === 'android' ? <KeyboardAvoider style={{ flex: 1 }}>{scroll}</KeyboardAvoider> : scroll;
}
