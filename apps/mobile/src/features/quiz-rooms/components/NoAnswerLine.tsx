import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { UiText } from '@/shared/ui/UiText';

import { memberDisplayName } from '../copy/member-name';
import { spokenList } from '../copy/spoken';
import { AvatarStack } from './AvatarStack';
import type { RoomIconName } from './types';

/** «لم يُجب» and the members who did not answer the question (frames QuizRoomReveal and QuizRoomAnswers). Nothing when all did. */
export function NoAnswerLine({
  members,
  surface,
  testID = 'no-answer-line',
}: {
  members: readonly { seat: number; icon: RoomIconName; name: string | null }[];
  /** The colour it stands on. */
  surface: string;
  testID?: string;
}) {
  const { t } = useTranslation();
  const locale = useLocale();
  const { colors } = useTheme();
  if (members.length === 0) {
    return null;
  }
  const names = members.map((member) => memberDisplayName(member.name, t(`quizRooms.icon.${member.icon}`)));
  return (
    <View
      accessibilityLabel={spokenList([t('quizRooms.reveal.noAnswer'), ...names], locale)}
      accessible
      style={{ alignItems: 'center', flexDirection: 'row', gap: 10 }}
      testID={testID}
    >
      <UiText style={{ color: colors.inkMuted, fontSize: 13 }} variant="caption">
        {t('quizRooms.reveal.noAnswer')}
      </UiText>
      <View style={{ flexShrink: 1 }}>
        <AvatarStack members={members} surface={surface} testID={`${testID}-members`} />
      </View>
    </View>
  );
}
