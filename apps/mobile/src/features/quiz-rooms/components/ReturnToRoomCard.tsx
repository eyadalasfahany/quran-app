import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { useTheme } from '@/core/theme';
import { UiText } from '@/shared/ui/UiText';
import { V2Card } from '@/shared/ui/V2Card';

import { MemberAvatar } from './MemberAvatar';
import { RoomActionButton } from './RoomActionButton';
import type { RoomIconName } from './types';

/** The kept place's card (frame QuizHomeRoomsReturn): the host's icon, the room, its status, and the two buttons. */
export function ReturnToRoomCard({
  icon,
  roomTitle,
  statusLine,
  onReturn,
  onLeave,
  testID = 'return-to-room-card',
}: {
  icon: RoomIconName;
  roomTitle: string;
  statusLine: string;
  onReturn: () => void;
  onLeave: () => void;
  testID?: string;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  return (
    <V2Card style={{ gap: 12 }} testID={testID}>
      <View style={{ alignItems: 'center', flexDirection: 'row', gap: 12 }}>
        <MemberAvatar icon={icon} size={52} />
        <View style={{ flex: 1, gap: 2, minWidth: 0 }}>
          <UiText style={{ color: colors.goldInk, fontSize: 12 }} variant="caption" weight={600}>
            {t('quizRooms.return.heading')}
          </UiText>
          <UiText accessibilityRole="header" style={{ fontSize: 24, lineHeight: 36 }} variant="displaySm">
            {roomTitle}
          </UiText>
          <UiText style={{ color: colors.inkMuted, fontSize: 13 }} variant="caption">
            {statusLine}
          </UiText>
        </View>
      </View>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <View style={{ flex: 1 }}>
          <RoomActionButton label={t('quizRooms.return.return')} onPress={onReturn} testID={`${testID}-return`} />
        </View>
        <View style={{ flex: 1 }}>
          <RoomActionButton label={t('quizRooms.return.leave')} onPress={onLeave} testID={`${testID}-leave`} tone="plain" />
        </View>
      </View>
    </V2Card>
  );
}
