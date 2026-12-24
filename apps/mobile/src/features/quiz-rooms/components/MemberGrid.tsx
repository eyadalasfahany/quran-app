import { View } from 'react-native';

import { memberDisplayName } from '../copy/member-name';

import { EmptyMemberPlace } from './EmptyMemberPlace';
import { MemberCell } from './MemberCell';
import type { RoomIconName, RoomMemberView } from './types';

const DEFAULT_COLUMNS = 5;

export type MemberGridLabels = {
  ready: string;
  notReady: string;
  host: string;
  offline: string;
  /** The host's hint on another member's cell: removing them. */
  removeHint: string;
};

/**
 * The room's places, five to a row (the lobby frame): each member's icon, name and state, and a dashed circle for every free
 * place up to `places`. Only the host can press a member (to remove them), and never themselves; `onMemberPress` is passed
 * only to the host. Each cell is memoised, so one member's change re-renders that cell alone.
 */
export function MemberGrid({
  members,
  places,
  columns = DEFAULT_COLUMNS,
  iconName,
  labels,
  onMemberPress,
  testID = 'member-grid',
}: {
  members: readonly RoomMemberView[];
  places: number;
  /** Places in a row: five, or ten on a wide window (frame QuizRoomLobbyExpanded). */
  columns?: number;
  /** The icon's name in the app's language: «الهلال», «Crescent». */
  iconName: (icon: RoomIconName) => string;
  labels: MemberGridLabels;
  onMemberPress?: (seat: number) => void;
  testID?: string;
}) {
  const free = Math.max(0, places - members.length);

  return (
    <View accessibilityRole="list" style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 12 }} testID={testID}>
      {members.map((member) => {
        const status = member.isHost
          ? labels.host
          : !member.online
            ? labels.offline
            : member.ready
              ? labels.ready
              : labels.notReady;
        const pressable = onMemberPress !== undefined && !member.isHost;
        return (
          <View key={member.seat} style={{ paddingHorizontal: 3, width: `${100 / columns}%` }}>
            <MemberCell
              hint={pressable ? labels.removeHint : undefined}
              member={member}
              name={memberDisplayName(member.name, iconName(member.icon))}
              onPress={pressable ? onMemberPress : undefined}
              status={status}
              testID={`${testID}-seat-${member.seat}`}
            />
          </View>
        );
      })}
      {Array.from({ length: free }, (_, index) => (
        <View key={`free-${index}`} style={{ alignItems: 'center', paddingHorizontal: 3, width: `${100 / columns}%` }}>
          <EmptyMemberPlace testID={`${testID}-free-${index}`} />
        </View>
      ))}
    </View>
  );
}
