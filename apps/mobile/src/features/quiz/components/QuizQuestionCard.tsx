import { useTranslation } from 'react-i18next';

import { useTheme } from '@/core/theme';
import { V2Card } from '@/shared/ui/V2Card';
import { arabicTextDirection } from '@/shared/ui/textStyles';
import { UiText } from '@/shared/ui/UiText';

import { difficultyKey } from '../data/difficulty-key';
import type { QuizDifficulty } from '../data/types';

/** Up to this many characters the question is 26 pt; longer questions (up to 245) are 22 pt, so they fit (frames). */
export const LARGE_QUESTION_MAX_CHARACTERS = 90;

/**
 * The question on its gold card: the category and difficulty above, the question in Amiri. The text is the stored text,
 * right to left and right aligned in both languages, never trimmed.
 */
export function QuizQuestionCard({
  category,
  difficulty,
  eyebrow,
  text,
  large = false,
  surface = 'gold',
  testID,
}: {
  category: string;
  difficulty: QuizDifficulty;
  /** Replaces the default «category · difficulty» line (the answered sheet shows when it was last answered). */
  eyebrow?: string;
  text: string;
  /** An iPad: larger and centred on a taller card (frame QuizQuestionExpanded). */
  large?: boolean;
  /** The solo quiz's gold card (default); the rooms draw the question on a white card (frames QuizRoomQuestion). */
  surface?: 'gold' | 'plain';
  testID?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const difficultyLabel = t(`quiz.play.difficulty.${difficultyKey(difficulty)}`);
  const brief = text.length <= LARGE_QUESTION_MAX_CHARACTERS;
  const size = large ? (brief ? 40 : 30) : brief ? 26 : 22;
  const line = eyebrow ?? t('quiz.play.eyebrow', { category, difficulty: difficultyLabel });

  return (
    <V2Card style={{ gap: 12, padding: large ? 32 : theme.space[5], paddingVertical: large ? 64 : theme.space[5] }} testID={testID} variant={surface}>
      <UiText tone="goldInk" variant="label" weight={500}>
        {line}
      </UiText>
      <UiText
        style={{ fontSize: size, lineHeight: Math.round(size * 1.7), ...arabicTextDirection, ...(large ? { textAlign: 'center' } : null) }}
        testID={testID ? `${testID}-text` : undefined}
        variant="displayMd"
      >
        {text}
      </UiText>
    </V2Card>
  );
}
