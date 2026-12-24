import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { useTheme } from '@/core/theme';
import { v2ToneColors } from '@/shared/ui/v2-tone';

import type { RoomTeamName } from './types';

/** A team's flag in its colour's tile (frames QuizRoomLobbyTeams, QuizRoomResultsTeams). Decorative: the team's name is beside it. */
export function TeamFlag({ team, testID }: { team: RoomTeamName; testID?: string }) {
  const { colors } = useTheme();
  const tone = v2ToneColors(colors, team);
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ alignItems: 'center', backgroundColor: tone.tile, borderRadius: 9, height: 28, justifyContent: 'center', width: 28 }}
      testID={testID}
    >
      <Svg fill="none" height={16} stroke={tone.ink} strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.9} viewBox="0 0 24 24" width={16}>
        <Path d="M6 21V4h11l-2.500 4L17 12H6" />
      </Svg>
    </View>
  );
}
