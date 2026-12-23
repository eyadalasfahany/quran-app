import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { formatNumber, type Locale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { SurahCartouche, UiText } from '@/shared/ui';

import type { ChapterRecord } from '../data/chapters';

/** The header of a surah. `ayahCount` is the shown riwayah's count when its text is drawn (ADR 0100); Hafs by default. */
export function SurahHeader({ chapter, ayahCount, testID }: { chapter: ChapterRecord; ayahCount?: number; testID?: string }) {
  const count = ayahCount ?? chapter.versesCount;
  const { t, i18n } = useTranslation();
  const theme = useTheme();
  const locale: Locale = i18n.language === 'en' ? 'en' : 'ar';
  const placeKey = chapter.revelationPlace === 'makkah' ? 'reader.revelation.makkah' : 'reader.revelation.madinah';

  return (
    <View
      accessibilityRole="header"
      style={{
        gap: theme.space[2],
        paddingBottom: theme.space[3],
        paddingTop: theme.space[4],
      }}
      testID={testID}
    >
      <SurahCartouche
        name={t('reader.surahTitle', { name: chapter.nameArabic })}
        testID={testID ? `${testID}-cartouche` : undefined}
        variant="full"
      />
      <UiText align="center" tone="muted" variant="caption">
        {/* The index's plural keys, so the count agrees in Arabic («٧ آيات», «٢٨٦ آية») and English. */}
        {t('library.surah.meta', {
          place: t(placeKey),
          count,
          n: formatNumber(count, locale),
        })}
      </UiText>
    </View>
  );
}
