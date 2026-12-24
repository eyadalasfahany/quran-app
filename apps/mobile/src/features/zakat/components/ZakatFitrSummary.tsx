import { useTranslation } from 'react-i18next';

import { formatNumber, useLocale } from '@/core/i18n';
import { Divider, UiText, V2Card } from '@/shared/ui';

import type { FitrFood, FitrResult } from '../data/fitr';
import type { Madhhab } from '../data/types';
import { currencyUnit, formatAmount, formatGrams } from '../utils/format-money';

import { ZakatDueBox } from './ZakatDueBox';
import { ZakatSummaryRow } from './ZakatSummaryRow';

/**
 * The al-Fitr result: the number of people, the amount per person, the highlighted total in kilograms of food and the
 * money total when the madhhab allows it. Weights come from the grams in `result`.
 */
export function ZakatFitrSummary({
  madhhab,
  food,
  people,
  result,
  currency,
}: {
  madhhab: Madhhab;
  food: FitrFood;
  people: number;
  result: FitrResult;
  currency: string;
}) {
  const { t } = useTranslation();
  const locale = useLocale();
  const unit = currencyUnit(currency, locale);
  const kg = (grams: number, key: 'plain' | 'wheat' | 'other' | 'staple' | 'egypt') =>
    t(`zakatFitr.result.amount.${key}` as never, { kg: formatGrams(grams / 1000, locale) });
  const wheat = madhhab === 'hanafi' && food === 'wheat';
  const totalKey = {
    egypt: 'egypt',
    hanafi: wheat ? 'wheat' : 'other',
    maliki: 'staple',
    shafii: 'staple',
    hanbali: 'plain',
  } as const;

  return (
    <V2Card style={{ gap: 12 }} testID="zakat-fitr-summary">
      <ZakatSummaryRow label={t('zakatFitr.result.people')} value={formatNumber(people, locale)} />
      <ZakatSummaryRow
        label={t('zakatFitr.result.perPerson')}
        value={kg(result.gramsPerPerson, wheat ? 'wheat' : 'plain')}
      />
      <ZakatDueBox label={t('zakatFitr.result.total')} value={kg(result.totalGrams, totalKey[madhhab])} />
      {result.totalValue === null ? null : (
        <ZakatSummaryRow
          label={t('zakatFitr.result.value')}
          strong
          value={`${formatAmount(result.totalValue, locale)} ${unit}`}
        />
      )}
      <Divider />
      <UiText align="center" tone="muted" variant="caption">
        {t('zakat.disclaimer')}
      </UiText>
    </V2Card>
  );
}
