import { useRef, type ComponentRef, type ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, View, type StyleProp, type ViewStyle } from 'react-native';

import { useKeyboardCover } from '@/core/layout/useKeyboardCover';

type Props = {
  children?: ReactNode;
  /**
   * `padding`: iOS lifts the content too. `none`: the list or scroll view inside already insets itself on iOS
   * (`automaticallyAdjustKeyboardInsets`, which Android does not have).
   */
  ios?: 'padding' | 'none';
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

/**
 * Keeps its content above the keyboard, on both platforms. Every screen or sheet with a text field sits in one (or uses
 * `KeyboardAwareScrollView`, which has it inside), so what is being typed is always in view. The app draws edge to edge, so
 * Android does not shrink the window for the keyboard: there it pads by the part the keyboard covers.
 */
export function KeyboardAvoider({ ios = 'padding', ...props }: Props) {
  if (Platform.OS === 'android') {
    return <AndroidAvoider {...props} />;
  }
  return ios === 'padding' ? <KeyboardAvoidingView behavior="padding" {...props} /> : <View {...props} />;
}

function AndroidAvoider({ children, style, testID }: Omit<Props, 'ios'>) {
  const ref = useRef<ComponentRef<typeof View>>(null);
  const { covered, measure } = useKeyboardCover(ref);
  return (
    <View onLayout={measure} ref={ref} style={[style, covered > 0 ? { paddingBottom: covered } : null]} testID={testID}>
      {children}
    </View>
  );
}
