// The header chip for the sources: «كل المصادر», or how many branches are chosen (frame FiqhFilteredEmpty, ADR 0114).
import { useTranslation } from 'react-i18next';

import { formatNumber, useLocale } from '@/core/i18n';

import { ALL_BRANCHES, isEverything, type FiqhSourceSelection } from '../api/fiqh-api';

import { FiqhHeaderChip } from './FiqhHeaderChip';

export function FiqhSourcesChip({
  sources,
  onPress,
  testID = 'fiqh-sources-chip',
}: {
  /** The saved selection; null means every source. */
  sources: FiqhSourceSelection | null;
  onPress: () => void;
  testID?: string;
}) {
  const { t } = useTranslation();
  const locale = useLocale();

  // The count is the number of madhhabs and fatwas chosen; an absent branch list means all five.
  const chosen = sources === null || isEverything(sources) ? null : (sources.branches ?? ALL_BRANCHES).length;
  const label =
    chosen === null ? t('fiqh.sources.all') : t('fiqh.sources.chosen', { count: chosen, number: formatNumber(chosen, locale) });

  return (
    <FiqhHeaderChip accessibilityLabel={t('fiqh.sources.chip', { sources: label })} label={label} onPress={onPress} testID={testID} />
  );
}
