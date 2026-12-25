import { useTranslation } from 'react-i18next';
import { Linking, Text } from 'react-native';

import { uiFontFamilies, useTheme } from '@/core/theme';
import { UiText } from '@/shared/ui/UiText';

import { QUIZ_SOURCE_URL, quizSourceOf } from '../data/source';

/**
 * «هذا السؤال وإجابته من الدرر السنية»: the source under every answered question, its name a link (docs/plans/quiz.md §1.12). The
 * source is the question's own bank, read from its key (ADR 0155). `align: 'start'` puts it at the reading start (left in English, right in Arabic), as the rooms' reveal does.
 */
export function QuizCredit({ questionKey, testID, align = 'center' }: { questionKey: string; testID?: string; align?: 'center' | 'start' }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const bank = quizSourceOf(questionKey);
  const source = t(`quiz.credit.sources.${bank}`);

  return (
    <UiText align={align === 'start' ? 'left' : 'center'} testID={testID} tone="muted" variant="caption">
      {t('quiz.credit.before')}{' '}
      <Text
        accessibilityLabel={source}
        accessibilityRole="link"
        onPress={() => {
          void Linking.openURL(QUIZ_SOURCE_URL[bank]);
        }}
        style={{ color: colors.brand, fontFamily: uiFontFamilies[600], textDecorationLine: 'underline' }}
      >
        {source}
      </Text>
    </UiText>
  );
}
