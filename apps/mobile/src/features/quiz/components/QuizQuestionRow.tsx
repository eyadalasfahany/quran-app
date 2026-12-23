import { useTranslation } from 'react-i18next';

import { CardRow } from '@/shared/ui/CardRow';
import type { RowPosition } from '@/shared/ui/row-position';
import { V2ListRow } from '@/shared/ui/V2ListRow';

import { difficultyKey } from '../data/difficulty-key';
import type { QuizDifficulty, QuizQuestionState } from '../data/types';

import { QuizStatusMark } from './QuizStatusMark';

/** One question in «كل الأسئلة»: its state mark, the question as stored, and «القسم · الصعوبة». The row opens it. */
export function QuizQuestionRow({
  questionText,
  categoryName,
  difficulty,
  state,
  onPress,
  position = 'only',
  testID,
}: {
  questionText: string;
  categoryName: string;
  difficulty: QuizDifficulty;
  state: QuizQuestionState;
  onPress: () => void;
  /** The row's place in its group's card. */
  position?: RowPosition;
  testID?: string;
}) {
  const { t } = useTranslation();
  const difficultyLabel = t(`quiz.play.difficulty.${difficultyKey(difficulty)}`);

  return (
    <CardRow divider position={position}>
    <V2ListRow
      leading={<QuizStatusMark state={state} />}
      onPress={onPress}
      status={t(`quiz.state.${state}`)}
      subtitle={t('quiz.play.eyebrow', { category: categoryName, difficulty: difficultyLabel })}
      testID={testID}
      title={questionText}
    />
    </CardRow>
  );
}
