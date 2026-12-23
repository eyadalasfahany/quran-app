import { useTranslation } from 'react-i18next';
import { Linking, Text } from 'react-native';

import { uiFontFamilies, useTheme } from '@/core/theme';
import { UiText } from '@/shared/ui/UiText';

export const DORAR_URL = 'https://dorar.net';

/** «هذا السؤال وإجابته من الدرر السنية»: the source under every answered question, its name a link (docs/plans/quiz.md §1.12). */
export function QuizCredit({ testID }: { testID?: string }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const source = t('quiz.credit.source');

  return (
    <UiText align="center" testID={testID} tone="muted" variant="caption">
      {t('quiz.credit.before')}{' '}
      <Text
        accessibilityLabel={source}
        accessibilityRole="link"
        onPress={() => {
          void Linking.openURL(DORAR_URL);
        }}
        style={{ color: colors.brand, fontFamily: uiFontFamilies[600], textDecorationLine: 'underline' }}
      >
        {source}
      </Text>
    </UiText>
  );
}
