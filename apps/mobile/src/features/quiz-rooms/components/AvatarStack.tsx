import { View } from 'react-native';

import { MemberAvatar } from './MemberAvatar';
import type { RoomIconName } from './types';

const OVERLAP = 8;
const BORDER = 2;

/**
 * Members' icons in a row, each a little over the one before (frames QuizRoomReveal, QuizRoomAnswers, HomeV2). `surface` is
 * the colour behind them, drawn as a ring that keeps them apart. They wrap when there is no room. Decorative: what holds it
 * says the names.
 */
export function AvatarStack({
  members,
  size = 28,
  surface,
  overlap = OVERLAP,
  testID,
}: {
  members: readonly { seat: number; icon: RoomIconName }[];
  size?: number;
  surface: string;
  overlap?: number;
  testID?: string;
}) {
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ flexDirection: 'row', flexWrap: 'wrap', paddingStart: overlap, rowGap: 4 }}
      testID={testID}
    >
      {members.map((member) => (
        <View key={member.seat} style={{ borderColor: surface, borderRadius: size, borderWidth: BORDER, marginStart: -overlap }}>
          <MemberAvatar icon={member.icon} size={size} testID={testID ? `${testID}-${member.seat}` : undefined} />
        </View>
      ))}
    </View>
  );
}
