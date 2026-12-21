import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { useLocale } from '@/core/i18n';
import { UiText } from '@/shared/ui';

import { RULES } from '../data/rules';
import type { LineItem, Madhhab } from '../data/types';
import { citationText } from '../utils/citation';
import { currencyUnit, formatAmount } from '../utils/format-money';

/** One amount in a summary list: its principal, its amount and the rule's citation under it. */
export function ZakatLineItem({ item, madhhab, currency }: { item: LineItem; madhhab: Madhhab; currency: string }) {
  const { t } = useTranslation();
  const locale = useLocale();
  const citation = citationText(RULES[madhhab].citations[item.rule], t, locale);
  const amount = item.amount > 0 ? `${formatAmount(item.amount, locale)} ${currencyUnit(currency, locale)}` : null;

  return (
    <View style={{ gap: 2 }} testID={`zakat-line-${item.input}`}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
        <UiText style={{ flex: 1 }} variant="body">
          {t(`zakat.line.${item.input}` as never)}
        </UiText>
        {amount === null ? null : (
          <UiText variant="body" weight={500}>
            {amount}
          </UiText>
        )}
      </View>
      {citation === null ? null : (
        <UiText tone="muted" variant="caption">
          {citation}
        </UiText>
      )}
    </View>
  );
}
