import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { arabicTextDirection, UiText, V2Card } from '@/shared/ui';

import type { SourcePage } from '../data/sourceTexts';

/**
 * A passage quoted from a page on Ibn Baz's official site, binbaz.org.sa (ADR 0121): the Arabic on a card with a brand
 * bar at the start edge, then the page's title. In the English interface a note says the Arabic is the source's own
 * text.
 */
export function WorshipSourceQuote({
  arabic,
  source,
  testID = 'worship-source-quote',
}: {
  arabic: string;
  source: SourcePage;
  testID?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const locale = useLocale();

  return (
    <V2Card style={{ gap: 10, paddingHorizontal: 18, paddingVertical: 16 }} testID={testID}>
      <View
        style={{ backgroundColor: theme.colors.brandSurface, bottom: 14, start: 0, position: 'absolute', top: 14, width: 3 }}
        testID={`${testID}-bar`}
      />
      <UiText style={{ ...arabicTextDirection, lineHeight: 28 }} testID={`${testID}-arabic`} variant="body">
        {arabic}
      </UiText>
      {locale === 'en' ? (
        <UiText tone="muted" variant="caption">
          {t('worshipGuide.arabicSourceNote')}
        </UiText>
      ) : null}
      <UiText tone="muted" variant="caption">
        {t('worshipGuide.source', { title: source.title })}
      </UiText>
    </V2Card>
  );
}
