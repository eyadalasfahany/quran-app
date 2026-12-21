import { ScrollView, type ScrollViewProps } from 'react-native';

/** ScrollView that lifts its content above the keyboard (iOS; Android already resizes the window). */
export function KeyboardAwareScrollView(props: ScrollViewProps) {
  return (
    <ScrollView
      automaticallyAdjustKeyboardInsets
      keyboardDismissMode="interactive"
      keyboardShouldPersistTaps="handled"
      {...props}
    />
  );
}
