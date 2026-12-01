import { StyleSheet, View } from 'react-native';

import { MushafPageSkeleton } from './MushafPageSkeleton';

/**
 * The skeleton behind the Mushaf list. Every row is opaque, so it shows only where the list has not mounted
 * a row yet (a fast fling past `drawDistance`): never a blank page area. Static (no pulse, nothing tied to the scroll),
 * one column the page's width, and decorative: hidden from screen readers and never touched.
 */
export function MushafListBackdrop({ width, testID }: { width: number; testID?: string }) {
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, { alignItems: 'center' }]}
      testID={testID}
    >
      <View style={{ flex: 1, width }}>
        <MushafPageSkeleton testID={testID ? `${testID}-skeleton` : undefined} />
      </View>
    </View>
  );
}
