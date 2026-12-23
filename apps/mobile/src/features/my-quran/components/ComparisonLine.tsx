import { useTranslation } from 'react-i18next';

import { formatNumber, useLocale } from '@/core/i18n';
import { UiText } from '@/shared/ui';

import { comparisonWording } from '../stats/comparison-wording';
import type { MetricSeries } from '../stats/metric-series';
import type { Period } from '../stats/period';

/**
 * The comparison under a total: «أكثر بـ٩ صفحات من الأسبوع الماضي», «مثل الأسبوع الماضي», or, when this period is lower, only
 * the earlier value («٢٤ صفحة في الأسبوع الماضي»), never a reproach. Nothing when there is no comparison.
 */
export function ComparisonLine({
  period,
  series,
  testID = 'comparison-line',
}: {
  period: Period;
  series: MetricSeries;
  testID?: string;
}) {
  const { t } = useTranslation();
  const locale = useLocale();
  const wording = comparisonWording(series.comparison);
  if (wording === null || series.comparison === null) {
    return null;
  }
  const previous = t(`myQuran.dashboard.previous.${period}`);
  const earlier = series.comparison.previous;

  let text: string;
  if (wording.kind === 'equal') {
    text = t('myQuran.dashboard.compare.equal', { previous });
  } else {
    const count = wording.count;
    text =
      wording.kind === 'higher'
        ? // Higher: the genitive form («بصفحتين»), so the amount is the whole phrase.
          t('myQuran.dashboard.compare.higher', {
            count,
            amount: t(`myQuran.dashboard.quantityGenitive.${series.unit}`, { count, formatted: formatNumber(count, locale) }),
            previous,
          })
        : // Lower: a neutral statement of the earlier value («٢٤ صفحة في الأسبوع الماضي»), never a reproach.
          t('myQuran.dashboard.compare.lower', {
            amount: t(`myQuran.dashboard.quantity.${series.unit}`, { count: earlier, formatted: formatNumber(earlier, locale) }),
            previous,
          });
  }

  return (
    <UiText style={{ fontSize: 13, lineHeight: 18 }} testID={testID} variant="caption" weight={500}>
      {text}
    </UiText>
  );
}
