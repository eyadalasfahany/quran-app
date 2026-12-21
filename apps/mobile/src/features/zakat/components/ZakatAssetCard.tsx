import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { SegmentedControl, UiText, V2Card, type TileIcon } from '@/shared/ui';

import { ZakatAmountField } from './ZakatAmountField';
import { ZakatCardHeader } from './ZakatCardHeader';

export type ZakatAssetField = { id: string; label: string; value: string };

/**
 * One asset card: a title, its total and one or more amount fields, with an optional note and, for trade goods under
 * Maliki, the trader choice. The fields are the card's own (cash, shares, property, goods, money owed, debts).
 */
export function ZakatAssetCard({
  title,
  icon,
  total,
  unit,
  fields,
  note,
  trader,
  onChange,
  onFocus,
  onBlur,
  testID,
}: {
  title: string;
  icon: TileIcon;
  total: string | null;
  /** The chosen currency's unit, shown after each field. */
  unit: string;
  fields: readonly ZakatAssetField[];
  note?: string;
  /** The trader choice, shown only where the madhhab splits traders. */
  trader?: { value: 'active' | 'holding' | null; onChange: (value: 'active' | 'holding') => void };
  onChange: (id: string, text: string) => void;
  onFocus: (id: string) => void;
  onBlur: () => void;
  testID: string;
}) {
  const { t } = useTranslation();

  return (
    <V2Card style={{ gap: 12 }} testID={testID}>
      <ZakatCardHeader icon={icon} title={title} total={total} />
      {trader ? (
        <View style={{ gap: 6 }}>
          <UiText tone="muted" variant="caption">
            {t('zakat.card.goods.traderLabel')}
          </UiText>
          <SegmentedControl
            label={t('zakat.card.goods.traderLabel')}
            onChange={trader.onChange}
            options={[
              { key: 'active' as const, label: t('zakat.card.goods.active') },
              { key: 'holding' as const, label: t('zakat.card.goods.holding') },
            ]}
            testID={`${testID}-trader`}
            value={trader.value}
          />
        </View>
      ) : null}
      {fields.map((field) => (
        <ZakatAmountField
          key={field.id}
          label={field.label}
          onBlur={onBlur}
          onChangeText={(text) => onChange(field.id, text)}
          onFocus={() => onFocus(field.id)}
          testID={`${testID}-${field.id}`}
          unit={unit}
          value={field.value}
        />
      ))}
      {note ? (
        <UiText tone="muted" variant="caption">
          {note}
        </UiText>
      ) : null}
    </V2Card>
  );
}
