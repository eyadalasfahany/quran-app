import { useTranslation } from 'react-i18next';

import { useTheme } from '@/core/theme';
import { UiText } from '@/shared/ui';

/** The source line under every أحكام topic: Dr Saad al-Khathlan's lectures, the only source named (developer, 7 Dec 2026). */
export function PrayerFiqhSource({ testID = 'prayer-fiqh-source' }: { testID?: string }) {
  const { t } = useTranslation();
  const theme = useTheme();

  return (
    <UiText style={{ paddingHorizontal: theme.space[1] }} testID={testID} tone="muted" variant="caption">
      {t('prayerGuide.fiqh.source')}
    </UiText>
  );
}
