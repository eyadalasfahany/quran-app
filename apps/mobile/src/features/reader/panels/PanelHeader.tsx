import { useTranslation } from 'react-i18next';

import { formatNumber, type Locale } from '@/core/i18n';
import { SheetHeader } from '@/shared/ui';

export function PanelHeader({
  surahName,
  verseNumber,
  numberLabel,
  page,
  juz,
  onClose,
  closeLabel,
  tafsirSheet = false,
  sheetTitle,
  testID = 'panel-header',
}: {
  // The surah's Arabic name, a Quranic word.
  surahName: string;
  verseNumber: number;
  /** The shown riwayah's own numbers when they differ from Hafs (ADR 0100): «٢٥٣–٢٥٤». Replaces the verse number. */
  numberLabel?: string;
  page: number | null;
  juz: number | null;
  // The side panel has its own close; sheets pass one here.
  onClose?: () => void;
  closeLabel?: string;
  // The phone sheet on the tafsir tab titles the sheet «التفسير» and names the ayah beneath it.
  tafsirSheet?: boolean;
  // The sheet's title on the tafsir-sheet layout; the tafsir tab's title when absent.
  sheetTitle?: string;
  testID?: string;
}) {
  const { t, i18n } = useTranslation();
  const locale: Locale = i18n.language === 'en' ? 'en' : 'ar';
  const ayah = t('reader.ayahPanel.ayah', { number: numberLabel ?? formatNumber(verseNumber, locale) });
  const place =
    page === null || juz === null
      ? null
      : t('reader.toolbar.place', { juz: formatNumber(juz, locale), page: formatNumber(page, locale) });

  if (tafsirSheet) {
    return (
      <SheetHeader
        closeLabel={closeLabel ?? t('reader.sheet.close')}
        onClose={onClose}
        size="large"
        subtitle={`${surahName} · ${ayah}`}
        testID={testID}
        title={sheetTitle ?? t('reader.panel.tabs.tafsir')}
      />
    );
  }

  return (
    <SheetHeader
      closeLabel={closeLabel ?? t('reader.sheet.close')}
      onClose={onClose}
      size="compact"
      subtitle={place}
      testID={testID}
      title={`${surahName} · ${ayah}`}
    />
  );
}
