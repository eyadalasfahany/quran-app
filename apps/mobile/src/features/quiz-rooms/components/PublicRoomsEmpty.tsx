import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { useTheme } from '@/core/theme';
import { UiText } from '@/shared/ui/UiText';
import { V2Card } from '@/shared/ui/V2Card';

import { RoomActionButton } from './RoomActionButton';

/** The public list with no room open now (frame QuizRoomFindEmpty): it offers to make one, which others will see. */
export function PublicRoomsEmpty({ onCreate, testID = 'public-rooms-empty' }: { onCreate: () => void; testID?: string }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  return (
    <V2Card style={{ gap: 12 }} testID={testID}>
      <View style={{ alignItems: 'center', gap: 6, paddingVertical: 14 }}>
        <UiText accessibilityRole="header" align="center" style={{ fontSize: 22, lineHeight: 34 }} variant="displaySm">
          {t('quizRooms.find.empty')}
        </UiText>
        <UiText align="center" style={{ color: colors.inkMuted, fontSize: 14, lineHeight: 24 }} variant="caption">
          {t('quizRooms.find.emptyBody')}
        </UiText>
      </View>
      <RoomActionButton label={t('quizRooms.create.action')} onPress={onCreate} testID={`${testID}-action`} />
    </V2Card>
  );
}
