import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { formatNumber, useLocale } from '@/core/i18n';
import { useTextScale, useTheme } from '@/core/theme';
import { UiText } from '@/shared/ui';

/** The arch's text width on the phone frame; it grows with the text on an iPad, so the longest name still fits. */
const WIDTH = 240;

/** One name inside the arch (frame «AsmaaDetailV2»): «الاسم ٢» in gold over the name (Amiri 56), exactly as stored. */
export function NameHero({ nameAr, position, testID = 'name-hero' }: { nameAr: string; position: number; testID?: string }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const locale = useLocale();
  const width = Math.round(WIDTH * useTextScale());

  return (
    <View style={{ alignItems: 'center', gap: 14, width }} testID={testID}>
      <UiText style={{ color: theme.colors.goldInk }} variant="caption" weight={500}>
        {t('names.detail.eyebrow', { n: formatNumber(position, locale) })}
      </UiText>
      {/* As wide as the block, not as the name: some last letters reach past the text's own width and were cut. */}
      <UiText
        accessibilityRole="header"
        adjustsFontSizeToFit
        align="center"
        fullMarks
        minimumFontScale={0.4}
        numberOfLines={1}
        style={{ alignSelf: 'stretch', fontSize: 56, lineHeight: 84 }}
        testID={`${testID}-name`}
        variant="displaySm"
      >
        {nameAr}
      </UiText>
    </View>
  );
}
