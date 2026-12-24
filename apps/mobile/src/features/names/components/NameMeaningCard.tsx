import { useTranslation } from 'react-i18next';

import { useTheme } from '@/core/theme';
import { arabicTextDirection, UiText, V2Card } from '@/shared/ui';

/** The name's explanation (frame «AsmaaDetailV2»): the book's whole text, exactly as stored, a paragraph per line. Its book is named in the source card. */
export function NameMeaningCard({ text, testID = 'name-meaning' }: { text: string; testID?: string }) {
  const { t } = useTranslation();
  const theme = useTheme();

  return (
    <V2Card style={{ gap: 10, paddingHorizontal: 18, paddingVertical: 16 }} testID={testID}>
      <UiText accessibilityRole="header" style={{ color: theme.colors.goldInk }} variant="subhead" weight={600}>
        {t('names.detail.meaningHeading')}
      </UiText>
      {text.split('\n').map((paragraph, index) => (
        <UiText accessibilityLanguage="ar" key={index} selectable style={[{ lineHeight: 32 }, arabicTextDirection]} variant="body">
          {paragraph}
        </UiText>
      ))}
    </V2Card>
  );
}
