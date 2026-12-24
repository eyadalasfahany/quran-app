import { useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { Chip, Icon, type IconName } from '@/shared/ui';

import { currencyUnit } from '../utils/format-money';

const CHEVRON_DOWN: IconName = { ios: 'chevron.down', android: 'expand_more' };

/** The currency chip (ADR 0125): the picked unit and code, opens the currency sheet at /zakat-currency. */
export function ZakatCurrencyChip({
  currency,
  onPress,
  testID = 'zakat-currency',
}: {
  /** The picked currency code; its unit (ج.م for EGP in Arabic) shows before it. */
  currency: string;
  onPress: () => void;
  testID?: string;
}) {
  const locale = useLocale();
  const theme = useTheme();

  return (
    <Chip
      label={`${currencyUnit(currency, locale)} · ${currency}`}
      onPress={onPress}
      selected={false}
      testID={testID}
      trailing={<Icon color={theme.colors.goldInk} name={CHEVRON_DOWN} size={14} />}
    />
  );
}
