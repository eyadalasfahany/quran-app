import { useTranslation } from 'react-i18next';

import { IconButton } from '@/shared/ui/IconButton';

const HELP = { ios: 'questionmark', android: 'question_mark' } as const;

/** The round «؟» at the end of the top bar, which opens «كيف نلعب؟» (frames QuizRoomCreate, QuizRoomFind, QuizRoomLobby). */
export function RoomHelpButton({ onPress, testID = 'room-help-button' }: { onPress: () => void; testID?: string }) {
  const { t } = useTranslation();
  return <IconButton icon={HELP} iconSize={18} label={t('quizRooms.actions.help')} onPress={onPress} testID={testID} variant="raised" />;
}
