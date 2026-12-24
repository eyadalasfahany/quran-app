import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { UiText } from '@/shared/ui/UiText';
import { V2Card } from '@/shared/ui/V2Card';

import { memberDisplayName } from '../copy/member-name';
import { MemberAvatar } from './MemberAvatar';
import type { RoomPlayerView } from './types';

/** Whose icon is whose, at the top of «إجابات الجميع» (frame QuizRoomAnswers), with «(أنت)» after the reader's own. */
export function PlayersKey({ players, testID = 'players-key' }: { players: readonly RoomPlayerView[]; testID?: string }) {
  const { t } = useTranslation();
  return (
    <V2Card testID={testID}>
      <View style={{ columnGap: 16, flexDirection: 'row', flexWrap: 'wrap', rowGap: 10 }}>
        {players.map((player) => (
          <View key={player.seat} style={{ alignItems: 'center', flexDirection: 'row', gap: 6, maxWidth: '100%' }}>
            <MemberAvatar icon={player.icon} size={24} />
            <UiText numberOfLines={1} style={{ flexShrink: 1, fontSize: 13 }} variant="caption" weight={player.isMe ? 600 : 400}>
              {memberDisplayName(player.name, t(`quizRooms.icon.${player.icon}`))}
              {player.isMe ? ` ${t('quizRooms.results.me')}` : ''}
            </UiText>
          </View>
        ))}
      </View>
    </V2Card>
  );
}
