import { useTranslation } from 'react-i18next';

import { useLocale } from '@/core/i18n';
import { UiText, V2Card } from '@/shared/ui';

import { currencyUnit } from '../utils/format-money';

import { ZakatAmountField } from './ZakatAmountField';
import { ZakatCardHeader } from './ZakatCardHeader';
import { ZakatCurrencyChip } from './ZakatCurrencyChip';

const VALUE = { ios: 'banknote', android: 'payments' } as const;

/**
 * The money value per person, filled with the announced amount where there is one, and editable. Only Hanafi and
 * Dar al-Ifta show it.
 */
export function ZakatFitrValueCard({
  value,
  isAnnounced = false,
  onChangeText,
  currency,
  onOpenCurrency,
}: {
  value: string;
  /** The value is the announced amount, not one the user typed: the note then names its source. */
  isAnnounced?: boolean;
  onChangeText: (text: string) => void;
  currency: string;
  onOpenCurrency: () => void;
}) {
  const { t } = useTranslation();
  const locale = useLocale();

  return (
    <V2Card style={{ gap: 12 }} testID="zakat-fitr-value">
      <ZakatCardHeader
        icon={VALUE}
        title={t('zakatFitr.value.title')}
        total={null}
        trailing={<ZakatCurrencyChip currency={currency} onPress={onOpenCurrency} />}
      />
      <ZakatAmountField
        label={t('zakatFitr.value.label')}
        onChangeText={onChangeText}
        testID="zakat-fitr-value-input"
        unit={currencyUnit(currency, locale)}
        value={value}
      />
      <UiText tone="muted" variant="caption">
        {t(isAnnounced ? 'zakatFitr.value.defaultNote' : 'zakatFitr.value.note')}
      </UiText>
    </V2Card>
  );
}
