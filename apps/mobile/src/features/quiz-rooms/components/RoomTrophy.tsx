import { View } from 'react-native';
import { SvgXml } from 'react-native-svg';

import { useTheme } from '@/core/theme';

import { MemberAvatar } from './MemberAvatar';
import { trophyArt } from './trophy-art';
import type { RoomIconName } from './types';

/** The trophy drawing's own shape, 96 × 112. */
const RATIO = 96 / 112;
const AVATAR = 40;

/**
 * The gold trophy of the first place with the winner's icon at its foot (frames QuizRoomResults, QuizRoomWinner). Without an
 * icon (a tie, a team) it is the trophy alone. `label` is what a screen reader says for it.
 */
export function RoomTrophy({ height, icon, label, testID = 'room-trophy' }: { height: number; icon?: RoomIconName; label: string; testID?: string }) {
  const { colors } = useTheme();
  return (
    <View accessibilityLabel={label} accessibilityRole="image" accessible testID={testID}>
      <SvgXml height={height} width={Math.round(height * RATIO)} xml={trophyArt} />
      {icon === undefined ? null : (
        <View style={{ borderColor: colors.surfaceRaised, borderRadius: AVATAR, borderWidth: 3, bottom: -9, end: -23, position: 'absolute' }}>
          <MemberAvatar icon={icon} size={AVATAR} testID={`${testID}-icon`} />
        </View>
      )}
    </View>
  );
}
