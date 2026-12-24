import { useTranslation } from 'react-i18next';

import { V2ListGroup } from '@/shared/ui/V2ListGroup';
import { V2ListRow } from '@/shared/ui/V2ListRow';

const ICON = { ios: 'list.bullet', android: 'format_list_bulleted' } as const;

/** «إجابات الجميع» in the results (frames QuizRoomResults and QuizRoomWinner): opens what everyone answered. */
export function EveryonesAnswersRow({ onPress, testID = 'everyones-answers' }: { onPress: () => void; testID?: string }) {
  const { t } = useTranslation();
  return (
    <V2ListGroup>
      <V2ListRow icon={ICON} onPress={onPress} subtitle={t('quizRooms.results.answersLine')} testID={testID} title={t('quizRooms.results.answers')} tone="green" />
    </V2ListGroup>
  );
}
