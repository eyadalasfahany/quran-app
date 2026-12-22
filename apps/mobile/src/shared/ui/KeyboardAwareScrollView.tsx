import { ScrollView, type ScrollViewProps } from 'react-native';

import { HIDDEN_SCROLL_INDICATORS } from '@/core/layout/hide-scroll-indicators';

/** ScrollView that lifts its content above the keyboard (iOS; Android already resizes the window). */
export function KeyboardAwareScrollView(props: ScrollViewProps) {
  return (
    <ScrollView
      {...HIDDEN_SCROLL_INDICATORS}
      automaticallyAdjustKeyboardInsets
      keyboardDismissMode="interactive"
      keyboardShouldPersistTaps="handled"
      {...props}
    />
  );
}
