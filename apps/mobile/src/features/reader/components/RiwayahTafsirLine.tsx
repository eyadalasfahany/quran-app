import { useTranslation } from 'react-i18next';

import { formatNumber, type Locale } from '@/core/i18n';
import { UiText } from '@/shared/ui';

/**
 * The line above a riwayah's tafsir when its numbers differ from Hafs (ADR 0100): «تفسير الآية ٢٥٥ بعدّ حفص» or «تفسير
 * الآيتين ١ و٢ بعدّ حفص». Renders nothing when the riwayah's numbers are the Hafs numbers. The joiner is the locale's.
 */
export function RiwayahTafsirLine({ hafsNumbers, riwayahNumbers }: { hafsNumbers: readonly number[]; riwayahNumbers: readonly number[] }) {
  const { t, i18n } = useTranslation();
  const locale: Locale = i18n.language === 'en' ? 'en' : 'ar';
  const same = hafsNumbers.length === riwayahNumbers.length && hafsNumbers.every((value, index) => value === riwayahNumbers[index]);
  if (same || hafsNumbers.length === 0) {
    return null;
  }
  const format = (value: number) => formatNumber(value, locale);
  const text =
    hafsNumbers.length === 1
      ? t('reader.riwayah.tafsirOneHafs', { number: format(hafsNumbers[0] ?? 0) })
      : t('reader.riwayah.tafsirManyHafs', { numbers: hafsNumbers.map(format).join(t('reader.riwayah.joiner')) });
  return (
    <UiText align="start" testID="riwayah-tafsir-line" tone="muted" variant="caption">
      {text}
    </UiText>
  );
}
