import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { formatNumber, useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { UiText } from '@/shared/ui';

/** One name inside the arch (frame «AsmaaDetailV2»): «الاسم ٢» in gold over the name (Amiri 56), exactly as stored. */
export function NameHero({ nameAr, position, testID = 'name-hero' }: { nameAr: string; position: number; testID?: string }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const locale = useLocale();

  return (
    <View style={{ alignItems: 'center', gap: 14, width: 240 }} testID={testID}>
      <UiText style={{ color: theme.colors.goldInk }} variant="caption" weight={500}>
        {t('names.detail.eyebrow', { n: formatNumber(position, locale) })}
      </UiText>
      <UiText accessibilityRole="header" adjustsFontSizeToFit align="center" minimumFontScale={0.6} numberOfLines={1} style={{ fontSize: 56, lineHeight: 84 }} variant="displaySm">
        {nameAr}
      </UiText>
    </View>
  );
}
