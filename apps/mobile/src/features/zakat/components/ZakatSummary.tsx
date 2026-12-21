import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { UiText, V2Card } from '@/shared/ui';

import type { Madhhab, ZakatResult } from '../data/types';
import { currencyUnit, formatAmount } from '../utils/format-money';

import { ZakatLineItem } from './ZakatLineItem';

/**
 * The live summary: the totals, the zakat (due now, or expected when the year completes), the amounts that wait for
 * receipt or sale, the ones no zakat is due on, the ones the sources do not settle, and the one-line notes.
 */
export function ZakatSummary({
  result,
  madhhab,
  hawlComplete,
}: {
  result: ZakatResult;
  madhhab: Madhhab;
  hawlComplete: boolean | null;
}) {
  const { t } = useTranslation();
  const locale = useLocale();
  const theme = useTheme();
  const unit = currencyUnit(result.currency, locale);
  const money = (value: number) => `${formatAmount(value, locale)} ${unit}`;
  const due = hawlComplete === true ? result.dueNow : result.expectedAtHawl;
  const belowNisab = result.reachesNisab === false && result.nisab !== null;

  return (
    <V2Card style={{ gap: 12 }} testID="zakat-summary">
      <Row label={t('zakat.summary.total')} value={money(result.totalAssets)} />
      {result.deducted > 0 ? <Row label={t('zakat.summary.deducted')} value={`−${money(result.deducted)}`} /> : null}
      <Row label={t('zakat.summary.zakatable')} strong value={money(result.zakatable)} />
      {result.reachesNisab === null ? (
        <UiText variant="body" weight={600}>
          {`${t('zakat.summary.needPrice')}. ${t('zakat.summary.needPriceNote')}`}
        </UiText>
      ) : (
        <View style={{ backgroundColor: theme.colors.fillSecondary, borderRadius: 16, gap: 2, padding: 12 }} testID="zakat-due">
          <UiText tone="muted" variant="caption">
            {hawlComplete === true ? t('zakat.summary.dueNow') : t('zakat.summary.expected')}
          </UiText>
          <UiText tone="brand" variant="displaySm" weight={700}>
            {money(due)}
          </UiText>
          {hawlComplete === true ? null : (
            <UiText tone="muted" variant="caption">
              {t('zakat.summary.expectedNote')}
            </UiText>
          )}
        </View>
      )}
      {belowNisab ? (
        <UiText tone="muted" variant="caption">
          {t('zakat.summary.belowNisab', { nisab: money(result.nisab?.amount ?? 0) })}
        </UiText>
      ) : null}
      {result.dueLater.length > 0 ? (
        <Group title={t('zakat.summary.dueLater')}>
          {result.dueLater.map((item) => (
            <ZakatLineItem currency={result.currency} item={item} key={`${item.input}-${item.rule}`} madhhab={madhhab} />
          ))}
        </Group>
      ) : null}
      {result.excluded.length > 0 ? (
        <Group note={t('zakat.summary.excludedNote')} title={t('zakat.summary.excluded')}>
          {result.excluded.map((item) => (
            <ZakatLineItem currency={result.currency} item={item} key={`${item.input}-${item.rule}`} madhhab={madhhab} />
          ))}
        </Group>
      ) : null}
      {result.unsettled.length > 0 ? (
        <Group note={t('zakat.summary.unsettledNote')} title={t('zakat.summary.unsettled')}>
          {result.unsettled.map((item) => (
            <ZakatLineItem currency={result.currency} item={item} key={`${item.input}-${item.rule}`} madhhab={madhhab} />
          ))}
        </Group>
      ) : null}
      <UiText tone="muted" variant="caption">
        {t('zakat.summary.lunarYear')}
      </UiText>
      <UiText tone="muted" variant="caption">
        {t('zakat.disclaimer')}
      </UiText>
    </V2Card>
  );
}

function Row({ label, value, strong = false }: { label: string; value: string; strong?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
      <UiText variant="body" weight={strong ? 600 : 400}>
        {label}
      </UiText>
      <UiText variant="body" weight={strong ? 600 : 500}>
        {value}
      </UiText>
    </View>
  );
}

function Group({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <View style={{ gap: 8 }}>
      <UiText variant="subhead" weight={600}>
        {title}
      </UiText>
      {children}
      {note ? (
        <UiText tone="muted" variant="caption">
          {note}
        </UiText>
      ) : null}
    </View>
  );
}
