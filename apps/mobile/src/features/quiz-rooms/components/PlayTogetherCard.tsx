import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { useTheme } from '@/core/theme';
import { UiText } from '@/shared/ui/UiText';
import { V2Card } from '@/shared/ui/V2Card';

import { CardLink } from './CardLink';
import { MemberAvatar } from './MemberAvatar';
import { RoomActionButton } from './RoomActionButton';

const CLUSTER = ['crescent', 'star', 'compass'] as const;
const AVATAR = 34;

/**
 * The «العب مع الآخرين» card on the quiz home (frame QuizHomeRooms): the eyebrow, the Amiri title «غرفة لك ولمن تحب», three
 * overlapping member icons, two buttons side by side («أنشئ غرفة» filled, «ادخل غرفة» outlined), then the two plain rows
 * with dividers: «تحدَّ صديقك» and «كيف نلعب؟», which is always there. Each press is one callback; the screen decides where
 * it goes.
 */
export function PlayTogetherCard({
  onCreate,
  onJoin,
  onChallenge,
  onHowTo,
  testID = 'play-together-card',
}: {
  onCreate: () => void;
  onJoin: () => void;
  onChallenge: () => void;
  onHowTo: () => void;
  testID?: string;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();

  return (
    <V2Card style={{ gap: 12 }} testID={testID}>
      <View style={{ alignItems: 'center', flexDirection: 'row', gap: 12 }}>
        <View style={{ flex: 1, gap: 2, minWidth: 0 }}>
          <UiText style={{ color: colors.goldInk, fontSize: 12 }} testID={`${testID}-eyebrow`} variant="caption" weight={600}>
            {t('quizRooms.home.title')}
          </UiText>
          <UiText accessibilityRole="header" style={{ fontSize: 24, lineHeight: 36 }} testID={`${testID}-headline`} variant="displayMd">
            {t('quizRooms.home.headline')}
          </UiText>
          <UiText style={{ color: colors.inkMuted, fontSize: 13 }} variant="caption">
            {t('quizRooms.home.line')}
          </UiText>
        </View>
        <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ flexDirection: 'row' }} testID={`${testID}-cluster`}>
          {CLUSTER.map((icon, index) => (
            <View key={icon} style={{ marginStart: index === 0 ? 0 : -10, borderColor: colors.surfaceRaised, borderRadius: AVATAR, borderWidth: 2 }}>
              <MemberAvatar icon={icon} size={AVATAR} />
            </View>
          ))}
        </View>
      </View>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <View style={{ flex: 1 }}>
          <RoomActionButton label={t('quizRooms.home.create')} onPress={onCreate} testID={`${testID}-create`} />
        </View>
        <View style={{ flex: 1 }}>
          <RoomActionButton label={t('quizRooms.home.join')} onPress={onJoin} testID={`${testID}-join`} tone="plain" />
        </View>
      </View>
      <View>
        <CardLink onPress={onChallenge} subtitle={t('quizRooms.home.challengeLine')} testID={`${testID}-challenge`} title={t('quizRooms.home.challenge')} />
        <CardLink onPress={onHowTo} subtitle={t('quizRooms.home.howToLine')} testID={`${testID}-howto`} title={t('quizRooms.howTo.title')} />
      </View>
    </V2Card>
  );
}
