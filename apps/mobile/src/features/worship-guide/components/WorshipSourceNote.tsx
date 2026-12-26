import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { UiText } from '@/shared/ui';

import type { SourcePage } from '../data/sourceTexts';

/**
 * The caption under a quoted passage (ADR 0126): in the English interface, a note that the Arabic is the source's own
 * text, then the source line with the page's title.
 */
export function WorshipSourceNote({ source, testID = 'worship-source-note' }: { source: SourcePage; testID?: string }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const locale = useLocale();

  return (
    <View style={{ gap: theme.space[1] }} testID={testID}>
      {locale === 'en' ? (
        <UiText tone="muted" variant="caption">
          {t('worshipGuide.arabicSourceNote')}
        </UiText>
      ) : null}
      <UiText tone="muted" variant="caption">
        {t('worshipGuide.source', { title: source.title })}
      </UiText>
    </View>
  );
}
