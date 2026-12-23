import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { formatNumber, useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { UiText, V2PillButton, V2ProgressBar } from '@/shared/ui';

const PROGRESS_WIDTH = 130;

/**
 * «توقفت عند» inside the index hero's arch (frame «IndexV2»): the surah (Amiri 50), «الآية ٩٧ من ١١١», a thin gold
 * bar for how far into the surah the reader is, and «أكمل القراءة».
 */
export function IndexLastRead({
  surahName,
  ayah,
  totalAyahs,
  onContinue,
  testID = 'index-last-read',
}: {
  surahName: string;
  ayah: number;
  totalAyahs: number;
  onContinue: () => void;
  testID?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const locale = useLocale();

  return (
    <View style={{ alignItems: 'center', gap: 6, width: 240 }} testID={testID}>
      <UiText style={{ color: theme.colors.goldInk }} variant="caption" weight={500}>
        {t('library.index.stoppedAt')}
      </UiText>
      <UiText align="center" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} style={{ fontSize: 50, lineHeight: 70 }} variant="displaySm">
        {surahName}
      </UiText>
      <UiText style={{ color: theme.colors.inkMuted, fontSize: 13 }} variant="caption">
        {t('library.index.ayahOf', { ayah: formatNumber(ayah, locale), total: formatNumber(totalAyahs, locale) })}
      </UiText>
      <View style={{ marginBottom: 10, marginTop: 4, width: PROGRESS_WIDTH }}>
        <V2ProgressBar height={3} progress={totalAyahs > 0 ? ayah / totalAyahs : 0} testID={`${testID}-progress`} />
      </View>
      {/* The pill sets alignSelf flex-start; its own row keeps it centred under the arch. */}
      <View>
        <V2PillButton label={t('library.index.continue')} onPress={onContinue} tone={theme.name === 'dark' ? 'gold' : 'brand'} testID={`${testID}-continue`} />
      </View>
    </View>
  );
}
