import { useTranslation } from 'react-i18next';

import { formatNumber, useLocale } from '@/core/i18n';
import { ArchPanel } from '@/shared/ui';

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
  const locale = useLocale();

  return (
    <ArchPanel
      action={{ label: t('library.index.continue'), onPress: onContinue }}
      eyebrow={t('library.index.stoppedAt')}
      notes={[t('library.index.ayahOf', { ayah: formatNumber(ayah, locale), total: formatNumber(totalAyahs, locale) })]}
      progress={totalAyahs > 0 ? ayah / totalAyahs : 0}
      testID={testID}
      title={surahName}
    />
  );
}
