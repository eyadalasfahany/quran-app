import { View } from 'react-native';

import { useTheme } from '@/core/theme';

/** The sheet's grabber: a 36 × 5 pt bar at the top centre, in the stroke colour, as the frame draws it. */
export function SheetGrabber({ testID }: { testID?: string }) {
  const { colors } = useTheme();
  return (
    <View
      accessible={false}
      style={{ alignSelf: 'center', backgroundColor: colors.cardStroke, borderRadius: 3, height: 5, width: 36 }}
      testID={testID}
    />
  );
}
