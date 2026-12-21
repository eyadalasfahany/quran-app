import { useTranslation } from 'react-i18next';
import { Switch, View } from 'react-native';

import { formatNumber, useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { UiText, V2Card } from '@/shared/ui';

import type { Karat } from '../data/types';

import { ZakatAmountField } from './ZakatAmountField';
import { ZakatCardHeader } from './ZakatCardHeader';

export type ZakatGoldRow = { karat: Karat; grams: string; worn: boolean; value: string | null };

/** Gold grams by karat, each with its worn switch and its value. */
export function ZakatGoldCard({
  total,
  rows,
  note,
  onGrams,
  onWorn,
  onFocus,
  onBlur,
}: {
  total: string | null;
  rows: readonly ZakatGoldRow[];
  note?: string;
  onGrams: (karat: Karat, text: string) => void;
  onWorn: (karat: Karat, worn: boolean) => void;
  onFocus: (field: string) => void;
  onBlur: () => void;
}) {
  const { t } = useTranslation();
  const locale = useLocale();
  const theme = useTheme();

  return (
    <V2Card style={{ gap: 12 }} testID="zakat-gold">
      <ZakatCardHeader icon={{ ios: 'seal', android: 'diamond' }} title={t('zakat.card.gold.title')} total={total} />
      {rows.map((row) => (
        <View key={row.karat} style={{ gap: 8 }}>
          <ZakatAmountField
            label={t('zakat.card.gold.karat', { karat: formatNumber(row.karat, locale) })}
            onBlur={onBlur}
            onChangeText={(text) => onGrams(row.karat, text)}
            onFocus={() => onFocus(`gold${row.karat}`)}
            testID={`zakat-gold-${row.karat}`}
            unit="غ"
            value={row.grams}
          />
          <View style={{ alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between', minHeight: 44 }}>
            <UiText tone="muted" variant="caption">
              {row.value === null ? '' : t('zakat.card.gold.value', { amount: row.value })}
            </UiText>
            <View style={{ alignItems: 'center', flexDirection: 'row', gap: 8 }}>
              <UiText tone="muted" variant="caption">
                {t('zakat.card.gold.worn')}
              </UiText>
              <Switch
                accessibilityLabel={`${t('zakat.card.gold.worn')} ${row.karat}`}
                accessibilityRole="switch"
                onValueChange={(worn) => onWorn(row.karat, worn)}
                thumbColor={theme.colors.surfaceRaised}
                trackColor={{ false: theme.colors.fillSecondary, true: theme.colors.brand }}
                value={row.worn}
              />
            </View>
          </View>
        </View>
      ))}
      {note ? (
        <UiText tone="muted" variant="caption">
          {note}
        </UiText>
      ) : null}
    </V2Card>
  );
}
