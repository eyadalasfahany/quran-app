import { useTranslation } from 'react-i18next';
import { Switch, View } from 'react-native';

import { useTheme } from '@/core/theme';
import { UiText, V2Card } from '@/shared/ui';

import { ZakatAmountField } from './ZakatAmountField';
import { ZakatCardHeader } from './ZakatCardHeader';

/** Silver grams with its worn switch. */
export function ZakatSilverCard({
  total,
  grams,
  worn,
  note,
  onGrams,
  onWorn,
  onFocus,
  onBlur,
}: {
  total: string | null;
  grams: string;
  worn: boolean;
  note?: string;
  onGrams: (text: string) => void;
  onWorn: (worn: boolean) => void;
  onFocus: (field: string) => void;
  onBlur: () => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();

  return (
    <V2Card style={{ gap: 12 }} testID="zakat-silver">
      <ZakatCardHeader icon={{ ios: 'circle.circle', android: 'adjust' }} title={t('zakat.card.silver.title')} total={total} />
      <ZakatAmountField
        label={t('zakat.card.silver.grams')}
        onBlur={onBlur}
        onChangeText={onGrams}
        onFocus={() => onFocus('silver')}
        testID="zakat-silver-grams"
        unit="غ"
        value={grams}
      />
      <View style={{ alignItems: 'center', flexDirection: 'row', gap: 8, justifyContent: 'flex-end', minHeight: 44 }}>
        <UiText tone="muted" variant="caption">
          {t('zakat.card.gold.worn')}
        </UiText>
        <Switch
          accessibilityLabel={`${t('zakat.card.gold.worn')} ${t('zakat.card.silver.title')}`}
          accessibilityRole="switch"
          onValueChange={onWorn}
          thumbColor={theme.colors.surfaceRaised}
          trackColor={{ false: theme.colors.fillSecondary, true: theme.colors.brand }}
          value={worn}
        />
      </View>
      {note ? (
        <UiText tone="muted" variant="caption">
          {note}
        </UiText>
      ) : null}
    </V2Card>
  );
}
