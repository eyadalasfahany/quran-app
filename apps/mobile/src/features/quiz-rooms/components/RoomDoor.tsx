import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { useTheme } from '@/core/theme';

const SIZE = 72;

/** The door in a white circle, in the arch of a room that cannot be entered (frames QuizRoomClosed, QuizRoomPlaying). Decorative. */
export function RoomDoor({ testID = 'room-door' }: { testID?: string }) {
  const { colors } = useTheme();
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        alignItems: 'center',
        backgroundColor: colors.surfaceRaised,
        borderColor: colors.cardStroke,
        borderRadius: SIZE / 2,
        borderWidth: 1,
        height: SIZE,
        justifyContent: 'center',
        width: SIZE,
      }}
      testID={testID}
    >
      <Svg fill="none" height={32} stroke={colors.goldInk} strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.6} viewBox="0 0 24 24" width={32}>
        <Path d="M6 21V4.500L15 3v18M4 21h16M15 6h3v15M12 12v1" />
      </Svg>
    </View>
  );
}
