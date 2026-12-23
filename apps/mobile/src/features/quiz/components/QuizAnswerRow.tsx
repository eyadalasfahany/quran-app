import { useTranslation } from 'react-i18next';

import { CardRow } from '@/shared/ui/CardRow';
import type { RowPosition } from '@/shared/ui/row-position';
import { V2ListRow } from '@/shared/ui/V2ListRow';

import { QuizStatusMark } from './QuizStatusMark';

/**
 * One answered question in «إجاباتي السابقة»: its mark, the question as stored, the reader's answer and, when it was wrong,
 * the right one. The whole row opens the answer sheet.
 */
export function QuizAnswerRow({
  questionText,
  yourAnswer,
  rightAnswer,
  correct,
  onPress,
  position = 'only',
  testID,
}: {
  questionText: string;
  yourAnswer: string;
  rightAnswer: string;
  correct: boolean;
  onPress: () => void;
  /** The row's place in its group's card. */
  position?: RowPosition;
  testID?: string;
}) {
  const { t } = useTranslation();
  const lines = [t('quiz.answers.you', { answer: yourAnswer })];
  if (!correct) {
    lines.push(t('quiz.answers.correct', { answer: rightAnswer }));
  }

  return (
    <CardRow divider position={position}>
    <V2ListRow
      leading={<QuizStatusMark state={correct ? 'right' : 'wrong'} />}
      onPress={onPress}
      status={t(correct ? 'quiz.state.right' : 'quiz.state.wrong')}
      subtitle={lines.join('\n')}
      testID={testID}
      title={questionText}
    />
    </CardRow>
  );
}
