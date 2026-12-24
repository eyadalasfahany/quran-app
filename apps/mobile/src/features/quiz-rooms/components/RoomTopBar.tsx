import { useTranslation } from 'react-i18next';

import { SceneHeader } from '@/shared/ui/SceneHeader';

import { RoomHelpButton } from './RoomHelpButton';

/** The top bar of the create and join screens: back, the title in the middle, and «؟» (frames QuizRoomCreate, QuizRoomFind, QuizRoomJoin). */
export function RoomTopBar({
  title,
  subtitle,
  onBack,
  onHelp,
  testID = 'room-top-bar',
}: {
  title: string;
  subtitle?: string;
  onBack: () => void;
  onHelp?: () => void;
  testID?: string;
}) {
  const { t } = useTranslation();
  return (
    <SceneHeader
      centered
      leadingLabel={t('quizRooms.join.back')}
      onLeading={onBack}
      subtitle={subtitle}
      testID={testID}
      title={title}
      titleLines={1}
      titleSize={24}
      trailing={onHelp === undefined ? undefined : <RoomHelpButton onPress={onHelp} testID={`${testID}-help`} />}
    />
  );
}
