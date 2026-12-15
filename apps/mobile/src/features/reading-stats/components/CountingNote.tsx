import { useTranslation } from 'react-i18next';

import { useTheme } from '@/core/theme';
import { UiText } from '@/shared/ui';

/** The stats page's footnote on how a page counts (ADR 0118 §1): once a day, and listening does not count. */
export function CountingNote({ testID = 'counting-note' }: { testID?: string }) {
  const { t } = useTranslation();
  const theme = useTheme();

  return (
    <UiText style={{ paddingHorizontal: theme.space[1] }} testID={testID} tone="muted" variant="caption">
      {t('readingStats.countingNote')}
    </UiText>
  );
}
