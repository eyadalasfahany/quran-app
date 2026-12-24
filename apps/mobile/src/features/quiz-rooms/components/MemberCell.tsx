import { memo } from 'react';
import { Pressable, View } from 'react-native';

import { useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { UiText } from '@/shared/ui/UiText';

import { spokenList } from '../copy/spoken';
import { useAvatarSize } from '../hooks/useAvatarSize';
import { MemberAvatar } from './MemberAvatar';
import type { RoomMemberView } from './types';

/**
 * One member in the grid: the avatar, the display name and the state under it («جاهز», «لم يجهز», «المنشئ», «غير متصل»).
 * With `onPress` (the host's, on another member) the whole cell is one button that says the name and the state. Memoised:
 * the grid passes each cell its own member and strings, so a change to another member does not re-render this cell.
 */
function MemberCellInner({
  member,
  name,
  status,
  onPress,
  hint,
  testID,
}: {
  member: RoomMemberView;
  name: string;
  status: string;
  onPress?: (seat: number) => void;
  /** What the press does, for a screen reader (the host's «إخراج من الغرفة»). */
  hint?: string;
  testID?: string;
}) {
  const size = useAvatarSize();
  const theme = useTheme();
  const { colors } = theme;
  const locale = useLocale();
  const offline = !member.online;
  const statusColor = member.ready && member.online ? colors.brand : colors.inkMuted;
  const body = (
    <>
      <MemberAvatar
        size={size}
        host={member.isHost}
        icon={member.icon}
        offline={offline}
        ready={member.ready && member.online}
        ring={member.isMe}
        testID={testID ? `${testID}-avatar` : undefined}
      />
      <UiText align="center" numberOfLines={1} style={{ fontSize: 13, maxWidth: '100%' }} variant="caption" weight={member.isHost ? 600 : 500}>
        {name}
      </UiText>
      <UiText align="center" numberOfLines={1} style={{ color: statusColor, fontSize: 12, minHeight: 14 }} variant="caption">
        {status}
      </UiText>
    </>
  );

  if (onPress === undefined) {
    return (
      <View accessible accessibilityLabel={spokenList([name, status], locale)} style={{ alignItems: 'center', gap: 5, minWidth: 0 }} testID={testID}>
        {body}
      </View>
    );
  }

  return (
    <Pressable
      accessibilityHint={hint}
      accessibilityLabel={spokenList([name, status], locale)}
      accessibilityRole="button"
      onPress={() => onPress(member.seat)}
      style={({ pressed }) => ({ alignItems: 'center', gap: 5, minHeight: 44, minWidth: 0, opacity: pressed ? theme.opacity.pressed : 1 })}
      testID={testID}
    >
      {body}
    </Pressable>
  );
}

export const MemberCell = memo(MemberCellInner);
