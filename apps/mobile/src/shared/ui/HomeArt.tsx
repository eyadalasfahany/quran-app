import type { ComponentProps } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { SvgXml } from 'react-native-svg';

/**
 * A Home v2 art piece (ADR 0116): decorative, so it is hidden from accessibility and takes no touches. Its size comes
 * from `width` and `height`; `style` places it.
 */
export function HomeArt({
  xml,
  width,
  height,
  style,
  preserveAspectRatio = 'xMidYMid meet',
  testID,
}: {
  xml: string;
  width: number | `${number}%`;
  height: number | `${number}%`;
  style?: StyleProp<ViewStyle>;
  preserveAspectRatio?: ComponentProps<typeof SvgXml>['preserveAspectRatio'];
  testID?: string;
}) {
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
      style={[{ height, width }, style]}
      testID={testID}
    >
      <SvgXml height="100%" preserveAspectRatio={preserveAspectRatio} width="100%" xml={xml} />
    </View>
  );
}
