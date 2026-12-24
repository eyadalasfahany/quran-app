import { useTranslation } from 'react-i18next';
import { Linking, Text } from 'react-native';

import { uiFontFamilies, useTheme } from '@/core/theme';
import { UiText } from '@/shared/ui/UiText';

export const DORAR_URL = 'https://dorar.net';

/** «هذا السؤال وإجابته من الدرر السنية»: the source under every answered question, its name a link (docs/plans/quiz.md §1.12). */
/** `align: 'start'` puts it at the reading start (left in English, right in Arabic), as the rooms' reveal does. */
export function QuizCredit({ testID, align = 'center' }: { testID?: string; align?: 'center' | 'start' }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const source = t('quiz.credit.source');

  return (
    <UiText align={align === 'start' ? 'left' : 'center'} testID={testID} tone="muted" variant="caption">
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
