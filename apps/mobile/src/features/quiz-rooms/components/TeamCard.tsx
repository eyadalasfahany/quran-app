import { Pressable, View } from 'react-native';

import { useTheme } from '@/core/theme';
import { UiText } from '@/shared/ui/UiText';
import { V2Card } from '@/shared/ui/V2Card';

import { MemberGrid, type MemberGridLabels } from './MemberGrid';
import { TeamFlag } from './TeamFlag';
import type { RoomIconName, RoomMemberView, RoomTeamName } from './types';

/**
 * One team of a teams room (frame QuizRoomLobbyTeams): its flag and name, a tag on the reader's own team
 * («فريقك»), or a «انضم إليه» button on the other, and the team's members in the grid. Its places are half the room's limit,
 * rounded up (plan §2).
 */
export function TeamCard({
  team,
  title,
  mine,
  joinLabel,
  onJoin,
  members,
  places,
  mineLabel,
  iconName,
  labels,
  onMemberPress,
  testID,
}: {
  team: RoomTeamName;
  title: string;
  /** The reader is on this team. */
  mine: boolean;
  joinLabel: string;
  onJoin?: () => void;
  members: readonly RoomMemberView[];
  places: number;
  mineLabel: string;
  iconName: (icon: RoomIconName) => string;
  labels: MemberGridLabels;
  onMemberPress?: (seat: number) => void;
  testID?: string;
}) {
  const { colors, opacity } = useTheme();

  return (
    <V2Card style={{ gap: 12 }} testID={testID}>
      <View style={{ alignItems: 'center', flexDirection: 'row', gap: 8, minHeight: 44 }}>
        <TeamFlag team={team} />
        <UiText accessibilityRole="header" style={{ flex: 1, fontSize: 20 }} variant="displaySm">
          {title}
        </UiText>
        {mine ? (
          <UiText style={{ color: colors.brand, fontSize: 13 }} testID={testID ? `${testID}-mine` : undefined} variant="caption" weight={600}>
            {mineLabel}
          </UiText>
        ) : onJoin ? (
          <Pressable
            accessibilityLabel={`${joinLabel}: ${title}`}
            accessibilityRole="button"
            onPress={onJoin}
            style={({ pressed }) => ({ justifyContent: 'center', minHeight: 44, opacity: pressed ? opacity.pressed : 1, paddingStart: 12 })}
            testID={testID ? `${testID}-join` : undefined}
          >
            <UiText style={{ color: colors.inkMuted, fontSize: 13 }} variant="caption">
              {joinLabel}
            </UiText>
          </Pressable>
        ) : null}
      </View>
      <MemberGrid
        iconName={iconName}
        labels={labels}
        members={members}
        onMemberPress={onMemberPress}
        places={places}
        testID={testID ? `${testID}-grid` : undefined}
      />
    </V2Card>
  );
}
