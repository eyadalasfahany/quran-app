import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { formatDate, formatTime, formatNumber, useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { Chip, Icon, UiText, V2PillButton, type IconName } from '@/shared/ui';

import { currencyUnit, formatAmount, formatGrams } from '../utils/format-money';
import { priceAge } from '../utils/price-age';
import { nextSyncHours } from '../utils/next-sync';
import type { ZakatPricesStatus } from '../hooks/useZakatPrices';
import type { Madhhab } from '../data/types';

const CHEVRON_DOWN: IconName = { ios: 'chevron.down', android: 'expand_more' };

/** The nisab line, when the price was last fetched, its stale or offline state, the currency and the retry. */
export function ZakatNisabBar({
  madhhab,
  amount,
  basis,
  grams,
  currency,
  displayCurrency,
  currencyFallback,
  status,
  fetchedAt,
  offline,
  now,
  onRetry,
  onOpenCurrency,
}: {
  madhhab: Madhhab;
  /** The nisab in the chosen currency; null when no price is known. */
  amount: number | null;
  basis: 'gold' | 'silver';
  grams: number;
  currency: string;
  /** Unit for the nisab amount; the picked code when omitted. Fallback USD uses this. */
  displayCurrency?: string;
  currencyFallback: boolean;
  status: ZakatPricesStatus;
  fetchedAt: string | null;
  offline: boolean;
  now: Date;
  onRetry: () => void;
  onOpenCurrency: () => void;
}) {
  const { t } = useTranslation();
  const locale = useLocale();
  const theme = useTheme();
  const unit = currencyUnit(displayCurrency ?? currency, locale);
  const pickedUnit = currencyUnit(currency, locale);
  const fetched = fetchedAt === null ? null : new Date(fetchedAt);
  const age = fetchedAt === null ? null : priceAge(fetchedAt, now);
  const basisLabel =
    madhhab === 'egypt'
      ? t('zakat.nisab.label.egypt')
      : t(`zakat.nisab.${basis}` as never, { grams: formatGrams(grams, locale) });

  return (
    <View style={{ gap: theme.space[2] }} testID="zakat-nisab">
      <View style={{ alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' }}>
        <UiText tone="muted" variant="caption">
          {t('zakat.nisab.today')}
        </UiText>
        <Chip
          label={`${pickedUnit} · ${currency}`}
          onPress={onOpenCurrency}
          selected={false}
          testID="zakat-currency"
          trailing={<Icon color={theme.colors.goldInk} name={CHEVRON_DOWN} size={14} />}
        />
      </View>
      <View style={{ alignItems: 'baseline', flexDirection: 'row', gap: theme.space[2], flexWrap: 'wrap' }}>
        <UiText testID="zakat-nisab-amount" variant="displaySm" weight={700}>
          {amount === null ? t('zakat.nisab.needed') : `${formatAmount(amount, locale)} ${unit}`}
        </UiText>
        <UiText tone="muted" variant="caption">
          {basisLabel}
        </UiText>
      </View>
      {fetched !== null && age !== null ? (
        <View style={{ gap: theme.space[1] }}>
          <UiText testID="zakat-nisab-updated" tone="brand" variant="caption">
            {t('zakat.price.updated', {
              date: `${formatDate(fetched.getTime(), locale)}، ${formatTime(fetched, locale)}`,
            })}
          </UiText>
          <UiText tone="muted" variant="caption">
            {t('zakat.price.nextSync', { hours: formatNumber(nextSyncHours(fetched, now), locale) })}
          </UiText>
          {age.stale ? <UiText tone="muted" variant="caption">{t('zakat.price.stale')}</UiText> : null}
          {offline ? <UiText tone="muted" variant="caption">{t('zakat.price.offline')}</UiText> : null}
        </View>
      ) : null}
      {status === 'none' ? (
        <View style={{ gap: theme.space[2] }}>
          <UiText variant="subhead" weight={600}>
            {t('zakat.price.neededTitle')}
          </UiText>
          <UiText tone="muted" variant="caption">
            {t('zakat.price.neededBody')}
          </UiText>
          <V2PillButton label={t('zakat.price.retry')} onPress={onRetry} testID="zakat-retry" />
        </View>
      ) : null}
      {currencyFallback ? (
        <UiText tone="muted" variant="caption">
          {t('zakat.price.fallbackCurrency', { currency: pickedUnit })}
        </UiText>
      ) : null}
    </View>
  );
}
