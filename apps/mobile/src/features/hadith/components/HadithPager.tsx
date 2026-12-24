import { useTranslation } from 'react-i18next';

import { formatNumber } from '@/core/i18n';
import { useLocale } from '@/core/i18n/useLocale';
import { ReaderPager } from '@/shared/ui';

import { formatHadithNumber } from '../format';

/** The hadith reader's pager: previous, «١٢٣٤ من ٥٤٣٢» and next, from the shared reader pager (ADR 0149). */
export function HadithPager({
  hasPrevious,
  hasNext,
  onPrevious,
  onNext,
  position,
  total,
  testID = 'hadith-pager',
}: {
  hasPrevious: boolean;
  hasNext: boolean;
  onPrevious: () => void;
  onNext: () => void;
  /** The hadith number being read, as text. */
  position: string;
  /** The collection's hadith count, or null to show the number alone. */
  total: number | null;
  testID?: string;
}) {
  const { t } = useTranslation();
  const locale = useLocale();
  const current = formatHadithNumber(position, locale);
  const text = total === null ? current : t('hadith.pager.position', { current, total: formatNumber(total, locale) });

  return (
    <ReaderPager
      hasNext={hasNext}
      hasPrevious={hasPrevious}
      nextLabel={t('hadith.pager.next')}
      onNext={onNext}
      onPrevious={onPrevious}
      position={text}
      previousLabel={t('hadith.pager.previous')}
      testID={testID}
    />
  );
}
