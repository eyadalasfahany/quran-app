import { View } from 'react-native';

import { useTheme } from '@/core/theme';

/**
 * The fade behind the reader's toolbar when it floats over the Mushaf page (frame MushafImmersiveControls, ADR 0104):
 * the page surface, solid to 62% of the height, clearing to the page below. Decorative, never touched.
 */
export function ReaderTopFade({ height, testID = 'reader-top-fade' }: { height: number; testID?: string }) {
  const theme = useTheme();

  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
      style={{
        backgroundImage: `linear-gradient(to bottom, ${theme.colors.surfacePage} 62%, transparent)`,
        height,
        left: 0,
        position: 'absolute',
        right: 0,
        top: 0,
      }}
      testID={testID}
    />
  );
}
